import { Download, Plus, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { APP_NAME, CAN_BUY, native, platform, PRIVACY_URL } from '../lib/config';
import { PENALTIES } from '../lib/content';
import { askNotifications, shareFile } from '../lib/device';
import { applyBody, Body, fresh, nutrition, Settings as S, State, today } from '../lib/engine';
import { privacyOptions, restore, setAdAge } from '../lib/money';
import { go, replaceState, setPremium, toast, update, useGame } from '../lib/store';
import { WEEKDAYS } from '../lib/time';
import { cx, Field, fmt, Hold, Seg, Sheet, Toggle, Win } from '../ui/kit';
import { DailyEditor } from './DailyEditor';
import { Paywall } from './Shop';
import { Top } from './Top';

const ACT = ['Mostly sitting', 'Lightly active', 'Active', 'Very active'];
export const BODY0: Body = { sex: 'm', cm: 170, kg: 70, act: 1, goal: 'keep' };
const clamp = (v: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(v) || lo)));

/** Body profile inputs with a live preview of the targets they produce. */
export function BodyForm({ body, age, onChange }: { body: Body; age: number; onChange: (b: Body) => void }) {
  const set = (p: Partial<Body>) => onChange({ ...body, ...p });
  const n = nutrition(body, age);
  return (
    <div className="stack">
      <Field label="Sex" hint="Used only for the energy formula"><Seg label="Sex" value={body.sex} onChange={v => set({ sex: v })} options={[{ v: 'm', l: 'Male' }, { v: 'f', l: 'Female' }]} /></Field>
      <div className="row wrap">
        <Field label="Height, cm"><input type="number" inputMode="numeric" min={120} max={230} defaultValue={body.cm} onBlur={e => set({ cm: clamp(e.target.value, 120, 230) })} /></Field>
        <Field label="Weight, kg"><input type="number" inputMode="numeric" min={30} max={250} defaultValue={body.kg} onBlur={e => set({ kg: clamp(e.target.value, 30, 250) })} /></Field>
      </div>
      <Field label="Activity"><Seg label="Activity" value={body.act} onChange={v => set({ act: v })} options={ACT.map((l, v) => ({ v: v as Body['act'], l }))} /></Field>
      <Field label="Goal" hint={age > 0 && age < 18 ? 'Under 18 the System sets maintenance targets only.' : undefined}>
        <Seg label="Goal" value={body.goal} onChange={v => set({ goal: v })} options={[{ v: 'lose', l: 'Lose fat' }, { v: 'keep', l: 'Maintain' }, { v: 'gain', l: 'Build muscle' }]} />
      </Field>
      <p className="body-preview mono small">{fmt(n.kcal)} kcal {n.goal === 'gain' ? 'goal' : 'limit'} · {n.protein} g protein · {n.water} glasses of water</p>
    </div>
  );
}

/** Editable list of daily prayer times. */
export function PrayerTimes({ times, onChange }: { times: string[]; onChange: (t: string[]) => void }) {
  return (
    <div className="stack-s">
      {times.map((t, i) => (
        <div className="row" key={i}>
          <input type="time" aria-label={`Prayer ${i + 1}`} value={t} onChange={e => e.target.value && onChange(times.map((x, j) => (j === i ? e.target.value : x)))} />
          {times.length > 1 && <button type="button" className="icon-btn" aria-label={`Remove prayer ${i + 1}`} onClick={() => onChange(times.filter((_, j) => j !== i))}><X size={16} strokeWidth={1.5} /></button>}
        </div>
      ))}
      {times.length < 7 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange([...times, '12:00'])}><Plus size={16} strokeWidth={1.5} />Add a time</button>}
    </div>
  );
}

const hours = Array.from({ length: 7 }, (_, h) => ({ v: h, l: h ? `${h}:00` : 'Midnight' }));

export function Settings() {
  const s = useGame();
  const set = (patch: Partial<S>) => update(d => { d.settings = { ...d.settings, ...patch }; });
  const [editing, setEditing] = useState(false);
  const [pay, setPay] = useState(false);
  const [incoming, setIncoming] = useState<State | null>(null);
  const [erase, setErase] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const custom = !PENALTIES.includes(s.settings.penalty);
  const [body, setBody] = useState<Body>(s.body ?? BODY0);
  const prayer = s.daily.find(i => i.name === 'Prayer');
  const setPrayers = (t: string[]) => update(d => {
    d.settings.prayers = [...t].sort();
    const p = d.daily.find(i => i.name === 'Prayer');
    if (p) p.target = t.length;
  });

  const exportData = async () => {
    try {
      await shareFile(`project-2027-backup-${today(s, Date.now())}.json`, JSON.stringify({ t: Date.now(), s }), 'application/json');
    } catch { toast('[ Export cancelled. ]'); }
  };
  const importData = async (f: File) => {
    try {
      const raw = JSON.parse(await f.text());
      const st = (raw?.s ?? raw) as State;
      if (st?.v !== 1 || !st.player || !Array.isArray(st.awards)) throw new Error();
      setIncoming(st);
    } catch { toast(`[ That file is not a ${APP_NAME} backup. ]`); }
  };
  const remind = async (k: 'remindAt' | 'warnAt', on: boolean, value: string) => {
    if (on && native && !(await askNotifications())) return toast('[ Notifications are off for this app in system settings. ]');
    set({ [k]: on ? value : '' });
  };

  return (
    <div className="page">
      <Top title="Settings" />
      <div className="cols">
        <Win title="Player">
          <div className="win-body stack">
            <Field label="Name"><input defaultValue={s.player.name} maxLength={24} onBlur={e => e.target.value.trim() && update(d => { d.player.name = e.target.value.trim(); })} /></Field>
            <Field label="Age" hint="Sets safe nutrition targets and which ads you can be shown. It stays on this device.">
              <input type="number" inputMode="numeric" min={5} max={120} defaultValue={s.player.age || ''} onBlur={e => {
                const a = clamp(e.target.value, 5, 120);
                if (!e.target.value || a === s.player.age) return;
                setAdAge(a);
                update(d => { d.player.age = a; applyBody(d); });
              }} />
            </Field>
            <button type="button" className="btn" onClick={() => setEditing(true)}>Edit daily quest</button>
            <Field label="Penalty quest" hint="Issued when a daily quest is missed. Make it something you would rather not do.">
              <select value={custom ? 'custom' : s.settings.penalty} onChange={e => set({ penalty: e.target.value === 'custom' ? 'My penalty' : e.target.value })}>
                {PENALTIES.map(p => <option key={p}>{p}</option>)}
                <option value="custom">Custom</option>
              </select>
            </Field>
            {custom && <Field label="Custom penalty"><input defaultValue={s.settings.penalty} maxLength={50} onBlur={e => e.target.value.trim() && set({ penalty: e.target.value.trim() })} /></Field>}
          </div>
        </Win>

        <Win title="Body profile" meta={s.body ? undefined : 'Not set'}>
          <div className="win-body stack">
            <BodyForm body={body} age={s.player.age} onChange={setBody} />
            <button type="button" className="btn btn-sm" onClick={() => { update(d => { d.body = body; applyBody(d); }); toast('[ Nutrition targets updated. ]'); }}>Save and update targets</button>
          </div>
        </Win>

        {prayer && (
          <Win title="Prayer times">
            <div className="win-body stack-s">
              <PrayerTimes times={s.settings.prayers.length ? s.settings.prayers : ['06:00']} onChange={setPrayers} />
              <span className="field-h">A reminder arrives at each time. The daily prayer count follows how many you set.</span>
            </div>
          </Win>
        )}

        <Win title="Schedule">
          <div className="win-body stack">
            <Field label="Day resets at" hint="Night owl? Move the reset to 3:00 so a late session still counts for that day.">
              <select value={s.settings.resetHour} onChange={e => update((d, now) => {
                // Moving the reset never counts as missing a day.
                d.settings.resetHour = Number(e.target.value);
                d.seen = today(d, now);
              })}>
                {hours.map(h => <option key={h.v} value={h.v}>{h.l}</option>)}
              </select>
            </Field>
            <div className="stack-s">
              <span className="field-l">Rest days</span>
              <div className="days" role="group" aria-label="Rest days">
                {WEEKDAYS.map((w, i) => (
                  <button type="button" key={w} aria-pressed={s.settings.restDays.includes(i)} aria-label={w} className={cx('day', s.settings.restDays.includes(i) && 'on')}
                    onClick={() => set({ restDays: s.settings.restDays.includes(i) ? s.settings.restDays.filter(x => x !== i) : [...s.settings.restDays, i] })}>{w[0]}</button>
                ))}
              </div>
              <span className="field-h">No daily quest and no penalty on these days. The streak holds.</span>
            </div>
            <Toggle on={!!s.settings.remindAt} onChange={on => remind('remindAt', on, '08:00')} label="Morning reminder" />
            {s.settings.remindAt && <input type="time" aria-label="Morning reminder time" value={s.settings.remindAt} onChange={e => e.target.value && set({ remindAt: e.target.value })} />}
            <Toggle on={!!s.settings.warnAt} onChange={on => remind('warnAt', on, '21:00')} label="Warning if the quest is still open" />
            {s.settings.warnAt && <input type="time" aria-label="Warning time" value={s.settings.warnAt} onChange={e => e.target.value && set({ warnAt: e.target.value })} />}
          </div>
        </Win>

        <Win title="Behaviour">
          <div className="win-body stack-s">
            <Toggle on={s.settings.autoScale} onChange={v => set({ autoScale: v })} label="Adaptive difficulty" hint="Weekly offer to raise targets after a full week, or lower them after a bad one" />
            <Toggle on={s.settings.holdToClear} onChange={v => set({ holdToClear: v })} label="Hold to clear" hint="Off: a single tap completes" />
            <Toggle on={s.settings.sound} onChange={v => set({ sound: v })} label="Sound" />
            <Toggle on={s.settings.haptics} onChange={v => set({ haptics: v })} label="Haptics" />
            <Field label="Motion"><Seg label="Motion" value={s.settings.motion} onChange={v => set({ motion: v })} options={[{ v: 'system', l: 'Follow system' }, { v: 'reduce', l: 'Reduced' }]} /></Field>
          </div>
        </Win>

        <Win title="Data" meta="Stored only on this device">
          <div className="win-body stack">
            <p className="t2 small">There is no account and no server. Export a backup before you change phones, then import it on the new one.</p>
            <div className="row wrap">
              <button type="button" className="btn btn-sm" onClick={exportData}><Upload size={16} strokeWidth={1.5} />Export backup</button>
              <button type="button" className="btn btn-sm" onClick={() => file.current?.click()}><Download size={16} strokeWidth={1.5} />Import backup</button>
              <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void importData(f); e.target.value = ''; }} />
            </div>
            <button type="button" className="btn btn-sm btn-ghost danger-text" onClick={() => setErase(true)}>Erase all data</button>
          </div>
        </Win>

        <Win title="Plan and privacy" meta={s.premium.active ? 'Ascendant' : 'Free'}>
          <div className="win-body stack-s">
            {!s.premium.active && CAN_BUY && <button type="button" className="btn btn-primary btn-sm" onClick={() => setPay(true)}>See Ascendant plans</button>}
            {CAN_BUY && <button type="button" className="btn btn-sm" onClick={async () => { const ok = await restore(); if (ok) setPremium(true); toast(ok ? '[ Purchase restored. ]' : '[ No active purchase found. ]'); }}>Restore purchases</button>}
            {s.premium.active && native && (
              <a className="btn btn-sm" href={platform === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions'} target="_blank" rel="noreferrer">Manage subscription</a>
            )}
            {native && <button type="button" className="btn btn-sm" onClick={() => privacyOptions()}>Ad privacy choices</button>}
            <a className="link small" href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy policy</a>
            <button type="button" className="link small" onClick={() => go('today')}>Back to today</button>
          </div>
        </Win>
      </div>

      {editing && <DailyEditor onClose={() => setEditing(false)} />}
      {pay && <Paywall onClose={() => setPay(false)} />}
      {incoming && (
        <Sheet title="Import backup" onClose={() => setIncoming(null)}>
          <div className="stack">
            <p className="t2">This replaces everything on this device with the backup of <b className="t1">{incoming.player.name}</b>, {incoming.awards.length} records.</p>
            <Hold className="btn-primary" onDone={() => { replaceState(incoming); setIncoming(null); toast('[ Backup restored. ]'); }} label="Hold to replace current data">Hold to replace</Hold>
          </div>
        </Sheet>
      )}
      {erase && (
        <Sheet title="Erase all data" onClose={() => setErase(false)}>
          <div className="stack">
            <p className="t2">Level, history, gold and settings are deleted from this device. A purchased plan stays with your store account.</p>
            <Hold className="btn-danger" ms={1500} onDone={() => { replaceState({ ...fresh(Date.now()), premium: s.premium }); setErase(false); }} label="Hold to erase everything">Hold to erase everything</Hold>
          </div>
        </Sheet>
      )}
    </div>
  );
}
