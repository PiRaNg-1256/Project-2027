import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { DailyItem, ItemKind, LIBRARY, STAT_KEYS, STATS } from '../lib/content';
import { makeItem, setProgress, today } from '../lib/engine';
import { toast, update, useGame } from '../lib/store';
import { cx, Field, Seg, Sheet, StatPick } from '../ui/kit';

export const MAX_OBJECTIVES = 10;

function ItemRow({ item, onChange, onRemove }: { item: DailyItem; onChange: (i: DailyItem) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<DailyItem>) => onChange({ ...item, ...patch });
  return (
    <li className={cx('ed-item', open && 'open')}>
      <button type="button" className="ed-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="grow">{item.name || 'Untitled'}</span>
        <span className="t3 small mono">{item.kind === 'check' ? 'check' : `${item.target} ${item.unit}`} · {STATS[item.stat].short}</span>
        <ChevronDown size={16} strokeWidth={1.5} className="chev" aria-hidden="true" />
      </button>
      {open && (
        <div className="ed-body">
          <Field label="Name"><input value={item.name} maxLength={40} onChange={e => set({ name: e.target.value })} /></Field>
          <Field label="Stat it trains"><StatPick value={item.stat} onChange={stat => set({ stat })} /></Field>
          <Field label="How it is measured">
            <Seg label="Measure" value={item.kind} onChange={(kind: ItemKind) => set({ kind, unit: kind === 'timer' ? 'min' : kind === 'check' ? '' : item.unit || 'reps', target: kind === 'check' ? 1 : Math.max(item.target, 1) })}
              options={[{ v: 'count', l: 'Count' }, { v: 'timer', l: 'Minutes' }, { v: 'check', l: 'Done or not' }]} />
          </Field>
          {item.kind !== 'check' && (
            <div className="grid3">
              <Field label="Target"><input inputMode="decimal" value={item.target} onChange={e => set({ target: Math.max(0.5, Number(e.target.value) || 0) })} /></Field>
              <Field label="Unit"><input value={item.unit} maxLength={12} disabled={item.kind === 'timer'} onChange={e => set({ unit: e.target.value })} /></Field>
              <Field label="Step"><input inputMode="decimal" value={item.step} onChange={e => set({ step: Math.max(0.5, Number(e.target.value) || 1) })} /></Field>
            </div>
          )}
          <button type="button" className="btn btn-sm btn-ghost danger-text" onClick={onRemove}><Trash2 size={16} strokeWidth={1.5} />Remove objective</button>
        </div>
      )}
    </li>
  );
}

/** Edits a list of objectives. Shared by onboarding and the daily quest sheet. */
export function ItemsEditor({ items, setItems }: { items: DailyItem[]; setItems: (i: DailyItem[]) => void }) {
  const [adding, setAdding] = useState(false);
  const add = (i: DailyItem) => {
    if (items.length >= MAX_OBJECTIVES) return toast(`[ A daily quest holds at most ${MAX_OBJECTIVES} objectives. ]`);
    setItems([...items, i]);
  };
  const unused = LIBRARY.filter(l => !items.some(i => i.name === l.name));
  return (
    <div className="stack">
      <ul className="ed-list">
        {items.map((it, n) => (
          <ItemRow key={it.id} item={it} onChange={i => setItems(items.map((x, k) => (k === n ? i : x)))} onRemove={() => setItems(items.filter((_, k) => k !== n))} />
        ))}
      </ul>
      {adding ? (
        <div className="lib">
          {STAT_KEYS.map(k => {
            const list = unused.filter(l => l.stat === k);
            return list.length ? (
              <div key={k} className="lib-group">
                <p className="t3 small">{STATS[k].name}</p>
                <div className="row wrap">
                  {list.map(l => (
                    <button type="button" key={l.name} className="btn btn-sm" onClick={() => add(makeItem(l.name, l.stat, l.kind, l.target, l.unit, l.step))}>{l.name}</button>
                  ))}
                </div>
              </div>
            ) : null;
          })}
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => add(makeItem('', 'str', 'count', 10, 'reps', 1))}><Plus size={16} strokeWidth={1.5} />Custom objective</button>
        </div>
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}><Plus size={16} strokeWidth={1.5} />Add objective</button>
      )}
    </div>
  );
}

export function DailyEditor({ onClose }: { onClose: () => void }) {
  const s = useGame();
  const [title, setTitle] = useState(s.questTitle);
  const [items, setItems] = useState(s.daily);
  const save = () => {
    if (items.some(i => !i.name.trim())) return toast('[ Every objective needs a name. ]');
    update((d, now) => {
      const day = today(d, now);
      const log = d.days[day];
      if (log?.cleared) log.snap ??= d.daily; // today's cleared quest keeps the objectives it was cleared with
      d.questTitle = title.trim() || 'Daily quest';
      d.daily = items.map(i => ({ ...i, name: i.name.trim() }));
      if (!log?.cleared) for (const i of d.daily) setProgress(d, now, i.id, log?.p[i.id] || 0);
    });
    onClose();
  };
  return (
    <Sheet title="Daily quest" onClose={onClose} wide>
      <div className="stack">
        <Field label="Name"><input value={title} maxLength={32} onChange={e => setTitle(e.target.value)} /></Field>
        <ItemsEditor items={items} setItems={setItems} />
        <p className="t3 small">Changes apply now. A quest already cleared today keeps today’s targets.</p>
        <button type="button" className="btn btn-primary" onClick={save}>Save daily quest</button>
      </div>
    </Sheet>
  );
}
