import { Clapperboard } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CLASSES, ECHO_TIERS, STATS, TIER_COLOR } from '../lib/content';
import { ACHIEVEMENTS, adLeft, give, Loot, Notice, openBox, runGold, today } from '../lib/engine';
import { dismiss, onBack, rewarded, update, useGame, useNotices } from '../lib/store';
import { fmtDay } from '../lib/time';
import { BoxArt, cx, fmt, RankDial, Sigil } from '../ui/kit';

function LootList({ loot }: { loot: Loot[] }) {
  if (!loot.length) return <p className="t2">A random box was added to your inventory.</p>;
  return (
    <ul className="loot">
      {loot.map((l, i) => (
        <li key={i}><b className="num">{l.kind === 'shield' ? '1' : `+${fmt(l.amount)}`}</b><span>{l.kind === 'gold' ? 'gold' : l.kind === 'xp' ? 'XP' : 'streak shield'}</span></li>
      ))}
    </ul>
  );
}

function Body({ n }: { n: Notice }) {
  const s = useGame();
  const day = today(s, Date.now());
  switch (n.kind) {
    case 'clear':
      return (
        <>
          <p className="ov-kicker">Daily quest</p>
          <h2 className="ov-title">Cleared</h2>
          <ul className="loot">
            <li><b className="num">+{n.xp}</b><span>XP</span></li>
            <li><b className="num">+{n.gold}</b><span>gold</span></li>
            <li><b className="num">+{n.boxes}</b><span>random box{n.boxes > 1 ? 'es' : ''}</span></li>
          </ul>
          {s.penalty && <p className="t3 small">XP was halved by the open penalty quest.</p>}
          <div className="ov-actions">
            <button type="button" className="btn btn-primary" onClick={() => { dismiss(); update((d, t) => [{ kind: 'loot', loot: openBox(d, t, false) }]); }}>Open a box now</button>
            {adLeft(s, 'gold', day) > 0 && (
              <button type="button" className="btn" onClick={() => { dismiss(); void rewarded('gold', (d, t) => { give(d, t, 'dgold:' + day, 0, 30, { label: 'Double gold', noWeaken: true }); }); }}>
                {!s.premium.active && <Clapperboard size={16} strokeWidth={1.5} />}Double the gold
              </button>
            )}
          </div>
        </>
      );
    case 'loot': {
      const tier = n.loot[0]?.tier;
      return (
        <>
          <BoxArt size={112} />
          {tier ? <h2 className="ov-tier">{tier}</h2> : <p className="ov-kicker">Random box</p>}
          <LootList loot={n.loot} />
        </>
      );
    }
    case 'login':
      return (
        <>
          <p className="ov-kicker">Daily login · day {n.step + 1} of 7</p>
          <h2 className="ov-title">Reward received</h2>
          <ul className="loot">
            {!!n.gold && <li><b className="num">+{n.gold}</b><span>gold</span></li>}
            {!!n.boxes && <li><b className="num">+{n.boxes}</b><span>random box{n.boxes > 1 ? 'es' : ''}</span></li>}
          </ul>
          <p className="t2">{n.step === 6 ? 'Track complete. Tomorrow it starts again at day 1.' : `Day ${n.step + 2} tomorrow. Do not break the chain.`}</p>
        </>
      );
    case 'levelup':
      return (
        <>
          <p className="ov-tier">Level up</p>
          <h2 className="ov-big num">{n.level}</h2>
          <p className="t2">+{n.level * 5} gold{n.level % 5 === 0 ? ' and a random box' : ''}.</p>
        </>
      );
    case 'rankup':
      return (
        <>
          <RankDial rank={n.rank} progress={0} color="var(--accent)" size={148} />
          <p className="ov-kicker">Trial cleared</p>
          <h2 className="ov-title">{n.rank}-rank</h2>
          <p className="t2">The System recognises your growth. Title unlocked: {n.rank}-rank player. Two random boxes added.</p>
        </>
      );
    case 'job':
      return (
        <>
          <p className="ov-kicker">Job change</p>
          <h2 className="ov-title">{CLASSES[n.stat][0]}</h2>
          <p className="t2">Assigned from your strongest stat, {STATS[n.stat].name}. It advances to {CLASSES[n.stat][1]} at A-rank and is reassessed at every rank up.</p>
        </>
      );
    case 'achievement': {
      const a = ACHIEVEMENTS.find(x => x.id === n.id)!;
      return (
        <>
          <p className="ov-kicker">Achievement</p>
          <h2 className="ov-title">{a.name}</h2>
          <p className="t2">{a.desc}. Title unlocked: <span className="t1">{a.title}</span>. A random box was added.</p>
        </>
      );
    }
    case 'echo': {
      const tier = ECHO_TIERS.findIndex(t => t.name === n.tier);
      return (
        <>
          <Sigil seed={n.id} tier={tier} color="var(--accent)" size={96} />
          <p className="ov-kicker">{tier ? 'Echo advanced' : 'Echo extracted'}</p>
          <h2 className="ov-title">{n.name}</h2>
          <p className="t2">{n.tier}. {ECHO_TIERS[tier].days} days without a break. This habit now fights on your side.</p>
        </>
      );
    }
    case 'penalty':
      return (
        <>
          <p className="ov-kicker danger-text">Warning</p>
          <h2 className="ov-title">Daily quest failed</h2>
          <p className="t2">Penalty quest issued: <span className="t1">{s.penalty?.task}</span>. XP gains are halved until it is complete.</p>
          {s.penalty?.appealable && <p className="t3 small">You can still protect {fmtDay(s.penalty.missed, { weekday: 'long' })} with a shield or a System appeal from the Today screen.</p>}
        </>
      );
    case 'return':
      return (
        <>
          <p className="ov-kicker">Player has returned</p>
          <h2 className="ov-title">{n.days} days away</h2>
          <p className="t2">No penalty for a long absence. The streak starts again today. So does everything else.</p>
        </>
      );
    case 'trialfail':
      return (
        <>
          <p className="ov-kicker danger-text">Trial failed</p>
          <h2 className="ov-title">{n.rank}-rank trial</h2>
          <p className="t2">The raised targets were not cleared before reset. Start the trial again on any day.</p>
        </>
      );
    case 'scale':
      return (
        <>
          <p className="ov-kicker">Difficulty review</p>
          <h2 className="ov-title">{n.dir > 0 ? 'You outgrew the quest' : 'The quest is too heavy'}</h2>
          <p className="t2">The System proposes new targets. Accept or keep them on the Today screen.</p>
        </>
      );
    case 'report': {
      const r = n.report;
      return (
        <>
          <p className="ov-kicker">Weekly report · {fmtDay(r.from)} to {fmtDay(r.to)}</p>
          <ul className="loot">
            <li><b className="num">{r.clears}/{r.due}</b><span>daily clears</span></li>
            <li><b className="num">{fmt(r.xp)}</b><span>XP</span></li>
            <li><b className="num">{Math.floor(r.focus / 60)}h {r.focus % 60}m</b><span>in dungeons</span></li>
          </ul>
          {r.top && <p className="t2">Most trained: {STATS[r.top].name}.</p>}
        </>
      );
    }
    case 'gate':
      return (
        <>
          <p className="ov-kicker">Gate cleared</p>
          <h2 className="ov-title">{n.title}</h2>
          <p className="t2">+{fmt(n.xp)} XP, +{fmt(n.xp / 4)} gold and a random box.</p>
        </>
      );
    case 'dungeon': {
      const run = s.runs.find(r => r.id === n.runId);
      return (
        <>
          <p className="ov-kicker">Dungeon cleared</p>
          <ul className="loot"><li><b className="num">+{n.xp}</b><span>XP</span></li><li><b className="num">+{n.gold}</b><span>gold</span></li></ul>
          {run && adLeft(s, 'loot', day) > 0 && (
            <div className="ov-actions">
              <button type="button" className="btn" onClick={() => { dismiss(); void rewarded('loot', (d, t) => { give(d, t, 'rloot:' + run.id, 0, runGold(run), { label: 'Dungeon loot', noWeaken: true }); }); }}>
                {!s.premium.active && <Clapperboard size={16} strokeWidth={1.5} />}Double the loot
              </button>
            </div>
          )}
        </>
      );
    }
  }
}

export function Notices() {
  const list = useNotices();
  const n = list[0];
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!n) return;
    ok.current?.focus();
    return onBack(dismiss);
  }, [n]);
  if (!n) return null;
  const danger = n.kind === 'penalty' || n.kind === 'trialfail';
  const tier = n.kind === 'loot' ? n.loot[0]?.tier : undefined;
  // big moments get the burst: level, rank, clears and the two rarest box tiers
  const burst = ['levelup', 'rankup', 'clear', 'job', 'echo'].includes(n.kind) || tier === 'epic' || tier === 'legendary';
  const tint = tier ? TIER_COLOR[tier] : n.kind === 'levelup' || n.kind === 'login' ? 'var(--gold)' : undefined;
  return (
    <div className={cx('ov', burst && 'ov-burst')} role="alertdialog" aria-modal="true" aria-label="System notice">
      <div className={cx('ov-win', danger && 'ov-danger')} key={list.length + n.kind} style={tint ? { '--c': tint } as React.CSSProperties : undefined}>
        <p className="ov-head mono">[ System ]{list.length > 1 && <span className="t3">{list.length - 1} more</span>}</p>
        <div className="ov-body"><Body n={n} /></div>
        <button ref={ok} type="button" className="btn btn-primary ov-ok" onClick={dismiss}>{list.length > 1 ? 'Next' : 'Confirm'}</button>
      </div>
    </div>
  );
}
