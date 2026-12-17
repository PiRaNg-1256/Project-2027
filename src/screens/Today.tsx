import { Check, ChevronRight, Coins, Gift, Info, Minus, Pencil, Play, Plus, Shield, Snowflake, Square } from 'lucide-react';
import { useState } from 'react';
import { HIDDEN, QUEST_XP, RANK_LEVEL, STAT_COLOR, STATS, DailyItem } from '../lib/content';
import {
  activeRun, applyBoost, applyScale, arcDay, arcOf, boosted, boostMult, claimDaily, claimLogin, clearPenalty, closeLog, completeHidden, completeQuest, dailyDone, DayLog, due,
  dueItems, isDone, isRestDay, LOGIN_REWARDS, loginStep, offers, protect, questDue, questGold, rerollHidden, setProgress, startTrial, State, streaks, target, today, toggleTimer, totals, trialReady,
} from '../lib/engine';
import { buzz, sound } from '../lib/device';
import { go, toast, update, useGame } from '../lib/store';
import { clock, dayBounds, diffDays, fmtDay, short } from '../lib/time';
import { AdButton, Bar, cx, fmt, Hold, Seg, Sheet, useNow, Voice, Win } from '../ui/kit';
import { DailyEditor } from './DailyEditor';
import { OfferCard } from './Shop';
import { Top } from './Top';

/** A boost skipped at the claim stays open for 15 minutes on the quest card: a real second chance. */
const BOOST_WINDOW = 15 * 60e3;
const REST_SECONDS = 60;
const n2 = (v: number) => (Number.isInteger(v) ? fmt(v) : v.toFixed(1));

function voiceLine(s: State, now: number) {
  const day = today(s, now);
  const log = s.days[day];
  const left = dayBounds(now, s.settings.resetHour).end - now;
  if (s.penalty) return { text: 'Penalty quest active. XP gains are halved until it is cleared.', danger: true };
  if (log?.cleared) return { text: `Daily quest cleared. Streak ${streaks(s, day).current}.` };
  if (isRestDay(s, day)) return { text: 'Rest day. The streak holds without a daily quest.' };
  if (s.freezeTo >= day) return { text: `Streak frozen through ${fmtDay(s.freezeTo, { weekday: 'long' })}. Clear anyway for the rewards.` };
  const list = dueItems(s, day);
  if (!list.length) return { text: 'No objectives set. Add them to receive a daily quest.' };
  const done = list.filter(i => isDone(i, log)).length;
  if (!done && !log?.trial) return { text: `Daily quest has arrived. ${list.length} objectives before reset.` };
  const tail = left < 3 * 3600e3 ? ` Penalty in ${short(left)}.` : '';
  return { text: `${done} of ${list.length} objectives cleared.${tail}`, danger: left < 3600e3 };
}

function NumberSheet({ item, value, onClose }: { item: DailyItem; value: number; onClose: () => void }) {
  const [v, setV] = useState(String(value || ''));
  const save = () => {
    const n = Number(v.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) return toast('[ Enter a number of 0 or more. ]');
    update((s, now) => setProgress(s, now, item.id, n));
    onClose();
  };
  return (
    <Sheet title={item.name} onClose={onClose}>
      <form className="stack" onSubmit={e => { e.preventDefault(); save(); }}>
        <label className="field">
          <span className="field-l">Total today, in {item.unit || 'units'}</span>
          <input autoFocus inputMode="decimal" value={v} onChange={e => setV(e.target.value)} />
        </label>
        <button className="btn btn-primary" type="submit">Save</button>
      </form>
    </Sheet>
  );
}

function Objective({ item, log, locked, now }: { item: DailyItem; log?: DayLog; locked: boolean; now: number }) {
  const [edit, setEdit] = useState(false);
  const [pop, setPop] = useState(0);
  const [tip, setTip] = useState(false);
  const [rest, setRest] = useState(0);
  const t = target(item, log);
  const v = log?.p[item.id] || 0;
  const done = isDone(item, log);
  const over = !!item.limit && v > t;
  const running = log?.timers?.[item.id];
  const set = (value: number) => {
    update((s, n) => setProgress(s, n, item.id, value));
    if (!item.limit && value >= t && v < t) { sound('tick'); buzz('success'); setPop(Date.now()); } else buzz('tap');
    if (item.stat === 'str' && item.kind === 'count' && value > v) setRest(Date.now() + REST_SECONDS * 1000);
  };
  const close = (c: boolean) => {
    update((s, n) => closeLog(s, n, item.id, c));
    if (c && !over) { sound('tick'); buzz('success'); setPop(Date.now()); }
  };
  const adds = item.unit === 'kcal' ? [100, 250, 500] : [item.step];
  return (
    <div className={cx('obj', done && 'done', over && 'over')} style={{ '--c': STAT_COLOR[item.stat] } as React.CSSProperties}>
      <div className="obj-top">
        <span className="obj-name">{done && <Check size={16} strokeWidth={2} className="obj-check" aria-hidden="true" />}{item.name}</span>
        <span className="tag tag-stat">{STATS[item.stat].short}</span>
        {item.tip && <button type="button" className="icon-btn icon-sm" aria-label={`How to: ${item.name}`} aria-expanded={tip} onClick={() => setTip(!tip)}><Info size={14} strokeWidth={1.5} /></button>}
        <span className="grow" />
        {item.kind === 'check' ? (
          <span className="obj-num"><b>{done ? 'Done' : 'Open'}</b></span>
        ) : (
          <button type="button" className="obj-num" disabled={locked} onClick={() => setEdit(true)} aria-label={`${item.name}: ${n2(v)} of ${n2(t)} ${item.unit}. Enter a value`}>
            <b>{n2(v)}</b><span>/ {n2(t)} {item.unit}{item.limit ? ' limit' : ''}</span>
          </button>
        )}
      </div>
      {tip && <p className="obj-tip t3 small">{item.tip}</p>}
      <Bar value={v} max={t} tone={over ? 'danger' : undefined} label={item.name} />
      {item.limit && !locked && <p className="t3 small">{log?.p[item.id + '!'] ? (over ? `Closed ${n2(v - t)} over the limit. The day still counts, this objective's XP does not.` : 'Closed within the limit.') : `${n2(Math.max(0, t - v))} ${item.unit} left. Close the log after your last meal.`}</p>}
      {!locked && (
        <div className="obj-ctl">
          {rest > now && <span className="rest num" aria-live="polite">Rest {Math.ceil((rest - now) / 1000)}s</span>}
          {item.kind === 'count' && !log?.p[item.id + '!'] && <>
            <button type="button" className="icon-btn" aria-label={`Remove ${item.step}`} disabled={v <= 0} onClick={() => set(Math.max(0, v - item.step))}><Minus size={16} strokeWidth={1.5} /></button>
            {adds.map(a => <button key={a} type="button" className="btn btn-sm" onClick={() => set(v + a)}><Plus size={16} strokeWidth={1.5} />{n2(a)}{a === 1 ? '' : ` ${item.unit}`}</button>)}
          </>}
          {item.limit && (log?.p[item.id + '!']
            ? <button type="button" className="btn btn-sm btn-ghost" onClick={() => close(false)}>Reopen log</button>
            : <Hold className="btn-sm" disabled={v <= 0} onDone={() => close(true)} label={`Hold to close the ${item.name} log`}>Close log</Hold>)}
          {item.kind === 'timer' && <>
            <button type="button" className={cx('btn btn-sm', running && 'btn-live')} onClick={() => { update((s, n) => toggleTimer(s, n, item.id)); buzz('tap'); }}>
              {running ? <><Square size={14} strokeWidth={1.5} />Stop <span className="mono">{clock(now - running)}</span></> : <><Play size={14} strokeWidth={1.5} />Start timer</>}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => set(v + item.step)}><Plus size={16} strokeWidth={1.5} />{item.step} min</button>
          </>}
          {item.kind === 'check' && (done
            ? <button type="button" className="btn btn-sm btn-ghost" onClick={() => set(0)}>Undo</button>
            : <Hold className="btn-sm" onDone={() => set(1)} label={`Hold to clear ${item.name}`}>Hold to clear</Hold>)}
        </div>
      )}
      {edit && <NumberSheet item={item} value={v} onClose={() => setEdit(false)} />}
      {!!pop && <span key={pop} className="xp-pop" aria-hidden="true" onAnimationEnd={() => setPop(0)}>+20 XP</span>}
    </div>
  );
}

function DailyQuest({ s, now }: { s: State; now: number }) {
  const [editing, setEditing] = useState(false);
  const day = today(s, now);
  const log = s.days[day];
  const { end } = dayBounds(now, s.settings.resetHour);
  const done = dailyDone(s, day);
  const rest = isRestDay(s, day);
  const list = (log?.cleared && log.snap ? log.snap : s.daily).filter(i => due(i, day));
  const xp = list.length * 20 + 50;
  const boxes = s.premium.active ? 2 : 1;
  const t = totals(s);
  const urgent = !log?.cleared && !rest && list.length > 0 && end - now < 3 * 3600e3;
  const cleared = list.filter(i => isDone(i, log)).length;
  const bkey = 'daily:' + day;
  const streak = streaks(s, day).current;
  return (
    <Win
      className="dq"
      tone={log?.trial ? 'accent' : undefined}
      title={log?.trial ? `${log.trial}-rank trial` : s.questTitle}
      meta={log?.trial ? 'Targets raised by half' : rest ? 'Rest day' : undefined}
      actions={<button type="button" className="icon-btn" aria-label="Edit daily quest" onClick={() => setEditing(true)}><Pencil size={16} strokeWidth={1.5} /></button>}
    >
      <div className={cx('dq-clock', urgent && 'urgent')}>
        <span className="dq-time num" aria-label={`${clock(end - now)} until reset`}>{clock(end - now)}</span>
        <span className="t3 small grow">until reset</span>
        {list.length > 0 && <span className="dq-count num" aria-label={`${cleared} of ${list.length} objectives done`}><b>{cleared}</b>/{list.length}</span>}
      </div>
      {list.length ? (
        <div className="obj-list">
          {list.map(i => <Objective key={i.id} item={i} log={log} locked={!!log?.cleared} now={now} />)}
        </div>
      ) : (
        <div className="empty"><p className="t1">No objectives</p><button className="btn" onClick={() => setEditing(true)}>Add objectives</button></div>
      )}
      <footer className="dq-foot">
        {log?.cleared ? (
          <>
            <p className="t2 small grow">Cleared at {new Date(log.cleared).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
            {!boosted(s, bkey) && <AdButton slot="boost" className="btn-primary" until={log.cleared + BOOST_WINDOW} grant={(d, n) => { applyBoost(d, n, { key: bkey, gold: 30, boxes }); }}>Boost ×{boostMult(bkey)}</AdButton>}
          </>
        ) : (
          <>
            <p className="dq-reward grow">
              <span className="mono">{xp} XP · 30 gold · {boxes} box{boxes > 1 ? 'es' : ''}</span>
              {xp >= t.need - t.into && <span className="lvup-hint block">Clearing this levels you up to {t.level + 1}</span>}
            </p>
            <button type="button" className="btn btn-primary btn-claim" disabled={!done} onClick={() => update((d, n) => claimDaily(d, n))}>Claim reward</button>
          </>
        )}
      </footer>
      {!log?.cleared && !rest && list.length > 0 && (
        <p className="dq-warn">{streak > 0
          ? `[ Warning ] Your ${streak}-day streak ends in ${clock(end - now)} unless the daily quest is cleared.`
          : '[ Warning ] Leave the daily quest unfinished and the System issues a penalty.'}</p>
      )}
      {editing && <DailyEditor onClose={() => setEditing(false)} />}
    </Win>
  );
}

/** 7-day track: one claim per day, missing a day restarts it. Shown until today's step is claimed. */
function LoginTrack({ s, day, now }: { s: State; day: string; now: number }) {
  const { step, claimed } = loginStep(s, day);
  const { end } = dayBounds(now, s.settings.resetHour);
  return (
    <Win className={cx('login', claimed && 'login-done')} title="Daily login" meta={claimed ? <>Day {step === 6 ? 1 : step + 2} in <span className="num">{clock(end - now)}</span></> : `Day ${step + 1} of 7`}>
      <ol className="login-days">
        {LOGIN_REWARDS.map((r, i) => (
          <li key={i} className={cx((i < step || (claimed && i === step)) && 'got', !claimed && i === step && 'now', i === 6 && 'last')}>
            <span className="login-d mono">{i + 1}</span>
            {r.boxes ? <Gift size={18} strokeWidth={2} aria-hidden="true" /> : <Coins size={18} strokeWidth={2} aria-hidden="true" />}
            <b className="num">{r.boxes ? `×${r.boxes}` : r.gold}</b>
          </li>
        ))}
      </ol>
      {claimed ? (
        <p className="win-body t3 small">Claimed. Miss tomorrow and the track drops back to day 1.</p>
      ) : (
        <div className="win-body row wrap">
          <p className="t3 small grow">Miss a day and the track starts over from day 1.</p>
          <button type="button" className="btn btn-primary btn-claim" onClick={() => update((d, n) => claimLogin(d, n))}>Claim</button>
        </div>
      )}
    </Win>
  );
}

function Penalty({ s }: { s: State }) {
  const p = s.penalty!;
  const now = useNow(1000);
  const { end } = dayBounds(now, s.settings.resetHour);
  return (
    <Win tone="danger" title="Penalty quest" meta={`Missed ${fmtDay(p.missed, { weekday: 'long' })}`}>
      <div className="win-body stack">
        <p className="penalty-task">{p.task}</p>
        <p className="t2 small">While this is open, every XP gain is halved. Clear it to lift the penalty.</p>
        <Hold className="btn-danger" onDone={() => update((d, n) => { clearPenalty(d, n); })} label="Hold to complete the penalty quest">Hold to complete</Hold>
        {p.appealable && (
          <div className="appeal">
            <p className="t2 small grow">Or protect the missed day and keep your streak. This closes for good in <span className="num t1">{clock(end - now)}</span>.</p>
            <div className="row wrap">
              <button type="button" className="btn btn-sm" disabled={s.inv.shields < 1} onClick={() => update(d => { protect(d, 'shield'); })}>
                <Shield size={16} strokeWidth={1.5} />Use shield <span className="mono t3">{s.inv.shields}</span>
              </button>
              <AdButton slot="appeal" grant={d => { protect(d, 'appeal'); }}>System appeal</AdButton>
            </div>
          </div>
        )}
      </div>
    </Win>
  );
}

function Hidden({ s }: { s: State }) {
  const h = s.hidden!;
  const q = HIDDEN.find(x => x.id === h.id);
  if (!q || h.state === 'declined') return null;
  return (
    <Win title="Hidden quest" meta={h.state === 'done' ? 'Completed' : `+30 XP · ${STATS[q.stat].short}`}>
      <div className="win-body stack">
        <p className={cx('hidden-text', h.state === 'done' && 't3')}>{q.text}</p>
        {h.state === 'offered' && (
          <div className="row wrap">
            <button type="button" className="btn btn-sm btn-primary" onClick={() => update(d => { d.hidden!.state = 'accepted'; })}>Accept</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => update(d => { d.hidden!.state = 'declined'; })}>Decline</button>
            <span className="grow" />
            <AdButton slot="reroll" grant={d => { rerollHidden(d); }}>Another</AdButton>
          </div>
        )}
        {h.state === 'accepted' && <Hold onDone={() => update((d, n) => completeHidden(d, n))} label="Hold to complete the hidden quest">Hold to complete</Hold>}
      </div>
    </Win>
  );
}

function SideQuests({ s }: { s: State }) {
  const day = today(s, Date.now());
  const list = s.quests.filter(q => questDue(q, day));
  return (
    <Win title="Quests" meta={list.length ? `${list.filter(q => q.done[day]).length} of ${list.length}` : undefined}
      actions={<button type="button" className="icon-btn" aria-label="Open quests" onClick={() => go('quests')}><ChevronRight size={18} strokeWidth={1.5} /></button>}>
      {list.length ? (
        <ul className="list">
          {list.map(q => (
            <li key={q.id} className={cx('li', q.done[day] && 'li-done')}>
              <span className="rank-tag">{q.rank}</span>
              <span className="grow li-text">{q.title}<span className="t3 small mono"> · {QUEST_XP[q.rank]} XP · {questGold(q)} gold</span></span>
              {q.done[day]
                ? <button type="button" className="tick on" aria-label={`Undo ${q.title}`} onClick={() => update((d, n) => completeQuest(d, n, q.id, false))}><Check size={16} strokeWidth={2} /></button>
                : <Hold className="tick" ms={450} onDone={() => update((d, n) => completeQuest(d, n, q.id, true))} label={`Hold to complete ${q.title}`}><Check size={16} strokeWidth={2} /></Hold>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="win-body"><p className="t3 small">Nothing due today. <button type="button" className="link" onClick={() => go('quests')}>Add a quest</button></p></div>
      )}
    </Win>
  );
}

function ArcCard({ s, day }: { s: State; day: string }) {
  const a = arcOf(s)!;
  const n = Math.min(arcDay(s, day), a.days);
  return (
    <Win className="arc-win" tone={s.arc!.broke ? 'danger' : undefined} title={a.name} meta={<span className="num">Day {n} of {a.days}</span>}
      actions={<button type="button" className="icon-btn" aria-label="Open arcs" onClick={() => go('quests')}><ChevronRight size={18} strokeWidth={1.5} /></button>}>
      <div className="win-body stack-s">
        <Bar value={n} max={a.days} tone={s.arc!.broke ? 'danger' : undefined} label={`${a.name} progress`} />
        <p className="t3 small">{s.arc!.broke
          ? `Broken on ${fmtDay(s.arc!.broke, { weekday: 'long' })}. Protect that day with a shield or an appeal before reset, or the arc ends.`
          : `${a.days - n} days to the title ${a.title}. Miss a day and the arc ends.`}</p>
      </div>
    </Win>
  );
}

function Condition({ s }: { s: State }) {
  const day = today(s, Date.now());
  const c = s.days[day]?.cond;
  const set = (k: 'energy' | 'mood' | 'sleep', v: number) =>
    update(d => { const log = (d.days[day] ??= { p: {} }); log.cond = { energy: 3, mood: 3, sleep: 7, ...log.cond, [k]: v }; });
  const scale = [1, 2, 3, 4, 5].map(v => ({ v, l: String(v) }));
  return (
    <Win title="Condition" meta={c ? 'Logged' : 'Feeds your insights'}>
      <div className="win-body cond">
        <span className="t2 small">Energy</span><Seg label="Energy" value={c?.energy ?? 0} onChange={v => set('energy', v)} options={scale} />
        <span className="t2 small">Mood</span><Seg label="Mood" value={c?.mood ?? 0} onChange={v => set('mood', v)} options={scale} />
        <span className="t2 small">Sleep</span>
        <Seg label="Hours of sleep" value={c?.sleep ?? 0} onChange={v => set('sleep', v)} options={[5, 6, 7, 8, 9].map(v => ({ v, l: v === 5 ? '≤5' : v === 9 ? '9+' : String(v) }))} />
      </div>
    </Win>
  );
}

export function Today() {
  const s = useGame();
  const now = useNow(1000);
  const day = today(s, now);
  const t = totals(s);
  const trial = trialReady(s, t.level);
  const log = s.days[day];
  const run = activeRun(s);
  const v = voiceLine(s, now);
  const dayN = diffDays(s.player.created, day) + 1;
  return (
    <div className="page">
      <Top title={fmtDay(day, { weekday: 'long', month: 'long', day: 'numeric' })} sub={`Day ${dayN}`} />
      <Voice text={v.text} tone={v.danger ? 'danger' : undefined} />
      <div className="today">
        <div className="col">
          {offers(s, now).slice(0, 1).map(o => <OfferCard key={o.key} o={o} />)}
          {!loginStep(s, day).claimed && <LoginTrack s={s} day={day} now={now} />}
          {s.penalty && <Penalty s={s} />}
          {s.scale && (
            <Win tone="accent" title={s.scale.dir > 0 ? 'The System raises the bar' : 'The System lowers the bar'}
              meta={s.scale.dir > 0 ? 'A full week cleared' : 'Two or fewer clears last week'}>
              <div className="win-body stack">
                <p className="t2 small">{s.scale.dir > 0
                  ? 'Counted objectives go up by about 10%. Small, steady increases are how the targets keep up with you.'
                  : 'Counted objectives go down by about 15% so the daily quest is winnable again.'}</p>
                <div className="row wrap">
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => update(d => applyScale(d, true))}>Accept</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => update(d => applyScale(d, false))}>Keep current targets</button>
                </div>
              </div>
            </Win>
          )}
          {trial && !log?.trial && !log?.cleared && (
            <Win tone="accent" title={`${trial}-rank trial available`} meta={`Level ${RANK_LEVEL[trial]} reached`}>
              <div className="win-body stack">
                <p className="t2 small">Start it on a day you can commit to. Every target is raised by half until reset. Clear it to rank up.</p>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => { update((d, n) => { startTrial(d, n); }); sound('notice'); }}>Begin the trial today</button>
              </div>
            </Win>
          )}
          <DailyQuest s={s} now={now} />
        </div>
        <div className="col">
          {run && (
            <button type="button" className="win win-link" onClick={() => go('dungeon')}>
              <span className="grow"><span className="t1">Dungeon in progress</span><span className="t3 small mono"> {clock(run.start + run.minutes * 60000 - now)} left</span></span>
              <ChevronRight size={18} strokeWidth={1.5} />
            </button>
          )}
          {s.arc && <ArcCard s={s} day={day} />}
          {s.freezeTo >= day && <p className="freeze-note small"><Snowflake size={16} strokeWidth={1.5} aria-hidden="true" />Streak frozen through {fmtDay(s.freezeTo, { weekday: 'long' })}</p>}
          {s.hidden?.day === day && <Hidden s={s} />}
          <SideQuests s={s} />
          <Condition s={s} />
          {loginStep(s, day).claimed && <LoginTrack s={s} day={day} now={now} />}
        </div>
      </div>
    </div>
  );
}
