import { Check, ChevronRight, Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { FREE_GATE_LIMIT, GATE_XP, QUEST_XP, Rank, RANKS, Stat, STATS } from '../lib/content';
import { clearGate, completeQuest, Gate, Quest, questDue, State, today, uid } from '../lib/engine';
import { toast, update, useGame } from '../lib/store';
import { addDays, diffDays, fmtDay, WEEKDAYS } from '../lib/time';
import { Bar, cx, Empty, Field, Hold, Seg, Sheet, StatPick, Win } from '../ui/kit';
import { Paywall } from './Shop';
import { Top } from './Top';

const rankOpts = (xp: Record<Rank, number>) => RANKS.map(r => ({ v: r, l: <span className="rank-opt"><b>{r}</b><span className="mono">{xp[r]}</span></span> }));

function QuestSheet({ quest, onClose }: { quest?: Quest; onClose: () => void }) {
  const [title, setTitle] = useState(quest?.title || '');
  const [stat, setStat] = useState<Stat>(quest?.stat || 'int');
  const [rank, setRank] = useState<Rank>(quest?.rank || 'D');
  const [days, setDays] = useState<number[] | null>(quest ? quest.days : null);
  const save = () => {
    if (!title.trim()) return toast('[ Name the quest. ]');
    if (days && !days.length) return toast('[ Pick at least one day, or make it one-time. ]');
    update((s, now) => {
      const q = quest && s.quests.find(x => x.id === quest.id);
      if (q) Object.assign(q, { title: title.trim(), stat, rank, days });
      else s.quests.push({ id: uid(), title: title.trim(), stat, rank, days, created: today(s, now), done: {} });
    });
    onClose();
  };
  return (
    <Sheet title={quest ? 'Edit quest' : 'New quest'} onClose={onClose}>
      <form className="stack" onSubmit={e => { e.preventDefault(); save(); }}>
        <Field label="Quest"><input autoFocus value={title} maxLength={60} placeholder="Call the dentist" onChange={e => setTitle(e.target.value)} /></Field>
        <Field label="Difficulty and XP" hint="Rank it by how much effort it really takes. Side quests pay at most 400 XP a day."><Seg label="Rank" value={rank} onChange={setRank} options={rankOpts(QUEST_XP)} /></Field>
        <Field label="Stat"><StatPick value={stat} onChange={setStat} /></Field>
        <Field label="Repeats">
          <Seg label="Repeats" value={days ? 'repeat' : 'once'} onChange={v => setDays(v === 'once' ? null : [1, 2, 3, 4, 5])}
            options={[{ v: 'once', l: 'One time' }, { v: 'repeat', l: 'On set days' }]} />
        </Field>
        {days && (
          <div className="days" role="group" aria-label="Days">
            {WEEKDAYS.map((w, i) => (
              <button type="button" key={w} aria-pressed={days.includes(i)} className={cx('day', days.includes(i) && 'on')}
                onClick={() => setDays(days.includes(i) ? days.filter(x => x !== i) : [...days, i].sort())}>{w[0]}</button>
            ))}
          </div>
        )}
        <div className="row">
          {quest && (
            <button type="button" className="btn btn-ghost danger-text" onClick={() => { update(s => { s.quests = s.quests.filter(q => q.id !== quest.id); }); onClose(); }}>
              <Trash2 size={16} strokeWidth={1.5} />Delete
            </button>
          )}
          <span className="grow" />
          <button type="submit" className="btn btn-primary">{quest ? 'Save' : 'Add quest'}</button>
        </div>
      </form>
    </Sheet>
  );
}

function GateSheet({ gate, onClose }: { gate?: Gate; onClose: () => void }) {
  const s = useGame();
  const live = gate && s.gates.find(g => g.id === gate.id);
  const [title, setTitle] = useState(gate?.title || '');
  const [stat, setStat] = useState<Stat>(gate?.stat || 'int');
  const [rank, setRank] = useState<Rank>(gate?.rank || 'C');
  const [deadline, setDeadline] = useState(gate?.deadline || '');
  const [steps, setSteps] = useState(gate?.steps.map(x => x.title) || ['', '', '']);
  const [step, setStep] = useState('');

  if (live) {
    const done = live.steps.filter(x => x.done).length;
    return (
      <Sheet title={live.title} onClose={onClose}>
        <div className="stack">
          <p className="t2 small mono">{live.rank}-rank gate · {STATS[live.stat].name} · {GATE_XP[live.rank]} XP{live.deadline ? ` · due ${fmtDay(live.deadline)}` : ''}</p>
          <Bar value={done} max={live.steps.length} label="Gate progress" />
          <ul className="list">
            {live.steps.map(st => (
              <li key={st.id} className={cx('li', st.done && 'li-done')}>
                <span className="grow li-text">{st.title}</span>
                <button type="button" className={cx('tick', st.done && 'on')} aria-pressed={st.done} aria-label={st.title} disabled={!!live.cleared}
                  onClick={() => update(d => { const g = d.gates.find(x => x.id === live.id)!; const x = g.steps.find(y => y.id === st.id)!; x.done = !x.done; })}>
                  <Check size={16} strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>
          {!live.cleared && (
            <form className="row" onSubmit={e => {
              e.preventDefault();
              if (!step.trim()) return;
              update(d => { d.gates.find(x => x.id === live.id)!.steps.push({ id: uid(), title: step.trim(), done: false }); });
              setStep('');
            }}>
              <input className="grow" value={step} maxLength={60} placeholder="Add a step" onChange={e => setStep(e.target.value)} aria-label="New step" />
              <button type="submit" className="icon-btn" aria-label="Add step"><Plus size={18} strokeWidth={1.5} /></button>
            </form>
          )}
          {live.cleared ? <p className="t2 small">Cleared {fmtDay(today(s, live.cleared))}</p> : (
            <Hold className="btn-primary" disabled={done < live.steps.length || !live.steps.length} onDone={() => update((d, n) => clearGate(d, n, live.id))}
              label="Hold to clear the gate">{done < live.steps.length ? `${live.steps.length - done} steps left` : 'Hold to clear the gate'}</Hold>
          )}
          <button type="button" className="btn btn-ghost danger-text" onClick={() => { update(d => { d.gates = d.gates.filter(g => g.id !== live.id); }); onClose(); }}>
            <Trash2 size={16} strokeWidth={1.5} />Delete gate
          </button>
        </div>
      </Sheet>
    );
  }

  const save = () => {
    const list = steps.map(x => x.trim()).filter(Boolean);
    if (!title.trim()) return toast('[ Name the gate. ]');
    if (!list.length) return toast('[ A gate needs at least one step. ]');
    update((d, now) => {
      d.gates.push({ id: uid(), title: title.trim(), stat, rank, deadline, created: today(d, now), steps: list.map(t => ({ id: uid(), title: t, done: false })) });
    });
    onClose();
  };
  return (
    <Sheet title="New gate" onClose={onClose}>
      <form className="stack" onSubmit={e => { e.preventDefault(); save(); }}>
        <p className="t2 small">A gate is a goal too big for one day: a race, an exam, a launch. Break it into steps and clear them one by one.</p>
        <Field label="Goal"><input autoFocus value={title} maxLength={60} placeholder="Run a 10 km race" onChange={e => setTitle(e.target.value)} /></Field>
        <Field label="Rank and XP"><Seg label="Rank" value={rank} onChange={setRank} options={rankOpts(GATE_XP)} /></Field>
        <Field label="Stat"><StatPick value={stat} onChange={setStat} /></Field>
        <Field label="Deadline" hint="Optional"><input type="date" value={deadline} min={addDays(today(s, Date.now()), 1)} onChange={e => setDeadline(e.target.value)} /></Field>
        <div className="stack-s">
          <span className="field-l">Steps</span>
          {steps.map((x, i) => (
            <input key={i} value={x} maxLength={60} placeholder={['Run 5 km without stopping', 'Run 8 km', 'Sign up for the race'][i] || 'Next step'}
              aria-label={`Step ${i + 1}`} onChange={e => setSteps(steps.map((y, k) => (k === i ? e.target.value : y)))} />
          ))}
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSteps([...steps, ''])}><Plus size={16} strokeWidth={1.5} />Another step</button>
        </div>
        <button type="submit" className="btn btn-primary">Open the gate</button>
      </form>
    </Sheet>
  );
}

function GateCard({ g, s, onOpen }: { g: Gate; s: State; onOpen: () => void }) {
  const done = g.steps.filter(x => x.done).length;
  const day = today(s, Date.now());
  const left = g.deadline ? diffDays(day, g.deadline) : null;
  const late = left !== null && left < 0 && !g.cleared;
  return (
    <button type="button" className={cx('gate', late && 'gate-late', g.cleared && 'gate-done')} onClick={onOpen}>
      <span className="gate-rank">{g.rank}</span>
      <span className="grow gate-body">
        <span className="t1">{g.title}</span>
        <span className="t3 small mono">
          {g.cleared ? 'Cleared' : `${done}/${g.steps.length} steps`}
          {!g.cleared && left !== null && (late ? ` · overdue by ${-left}d` : ` · ${left}d left`)}
        </span>
        <Bar value={done} max={g.steps.length} tone={late ? 'danger' : g.cleared ? 'muted' : undefined} label={g.title} />
      </span>
      <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
    </button>
  );
}

export function Quests() {
  const s = useGame();
  const [tab, setTab] = useState<'quests' | 'gates'>('quests');
  const [editQ, setEditQ] = useState<Quest | 'new' | null>(null);
  const [gate, setGate] = useState<Gate | 'new' | null>(null);
  const [pay, setPay] = useState(false);
  const day = today(s, Date.now());
  const active = s.quests.filter(q => !q.archived);
  const repeating = active.filter(q => q.days);
  const once = active.filter(q => !q.days && !Object.keys(q.done).some(d => d < day));
  const openGates = s.gates.filter(g => !g.cleared);
  const gateLocked = !s.premium.active && openGates.length >= FREE_GATE_LIMIT;

  const row = (q: Quest) => {
    const due = questDue(q, day);
    return (
      <li key={q.id} className={cx('li', q.done[day] && 'li-done')}>
        <span className="rank-tag">{q.rank}</span>
        <button type="button" className="grow li-text li-btn" onClick={() => setEditQ(q)}>
          {q.title}
          <span className="t3 small mono"> · {q.days ? (q.days.length === 7 ? 'daily' : q.days.map(d => WEEKDAYS[d]).join(' ')) : 'once'} · {STATS[q.stat].short}</span>
        </button>
        {due && (q.done[day]
          ? <button type="button" className="tick on" aria-label={`Undo ${q.title}`} onClick={() => update((d, n) => completeQuest(d, n, q.id, false))}><Check size={16} strokeWidth={2} /></button>
          : <Hold className="tick" ms={450} onDone={() => update((d, n) => completeQuest(d, n, q.id, true))} label={`Hold to complete ${q.title}`}><Check size={16} strokeWidth={2} /></Hold>)}
      </li>
    );
  };

  return (
    <div className="page">
      <Top title="Quests" sub={`${active.length} quests · ${openGates.length} open gates`} />
      <div className="row">
        <Seg label="View" value={tab} onChange={setTab} options={[{ v: 'quests', l: 'Side quests' }, { v: 'gates', l: 'Gates' }]} />
        <span className="grow" />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => (tab === 'quests' ? setEditQ('new') : gateLocked ? setPay(true) : setGate('new'))}>
          {tab === 'gates' && gateLocked ? <Lock size={16} strokeWidth={1.5} /> : <Plus size={16} strokeWidth={1.5} />}
          {tab === 'quests' ? 'New quest' : 'New gate'}
        </button>
      </div>
      {tab === 'quests' ? (
        <div className="cols">
          <Win title="Repeating" meta={`${repeating.length}`}>
            {repeating.length ? <ul className="list">{repeating.map(row)}</ul> : <Empty title="No repeating quests">Habits that are not part of the daily quest, like gym on Mon, Wed, Fri.</Empty>}
          </Win>
          <Win title="One-time" meta={`${once.length}`}>
            {once.length ? <ul className="list">{once.map(row)}</ul> : <Empty title="No one-time quests">Errands and tasks. Each pays XP by its rank.</Empty>}
          </Win>
        </div>
      ) : (
        <div className="stack">
          {s.gates.length ? (
            <div className="gates">{[...openGates, ...s.gates.filter(g => g.cleared)].map(g => <GateCard key={g.id} g={g} s={s} onOpen={() => setGate(g)} />)}</div>
          ) : (
            <Win title="No gates open"><Empty title="Open your first gate">A goal too big for one day, split into steps. Clearing one pays 60 to 1,600 XP and a random box.</Empty></Win>
          )}
          {!s.premium.active && <p className="t3 small">Free players hold {FREE_GATE_LIMIT} open gates at once. Ascendant removes the limit.</p>}
        </div>
      )}
      {editQ && <QuestSheet quest={editQ === 'new' ? undefined : editQ} onClose={() => setEditQ(null)} />}
      {gate && <GateSheet gate={gate === 'new' ? undefined : gate} onClose={() => setGate(null)} />}
      {pay && <Paywall onClose={() => setPay(false)} reason="Open more than three gates at once" />}
    </div>
  );
}
