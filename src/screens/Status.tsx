import { Check, Clapperboard, Lock, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { accentOf } from '../App';
import { licensePng } from '../lib/card';
import { CLASSES, ECHO_TIERS, RANK_LEVEL, STAT_COLOR, STAT_KEYS, STATS } from '../lib/content';
import { shareFile } from '../lib/device';
import { ACHIEVEMENTS, adLeft, echoTier, habitStreak, jobName, nextRank, State, streaks, titles, today, totals, trialReady } from '../lib/engine';
import { heatmap, insights, statGain, summary, xpByDay } from '../lib/records';
import { rewarded, toast, update, useGame } from '../lib/store';
import { diffDays, fmtDay } from '../lib/time';
import { Bar, cx, Empty, fmt, Radar, RankDial, Sheet, Sigil, Win } from '../ui/kit';
import { Paywall } from './Shop';
import { Top } from './Top';

function XpChart({ data }: { data: { day: string; xp: number }[] }) {
  // viewBox follows the real width so labels stay 11px on every screen
  const ref = useRef<HTMLElement>(null);
  const [W, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 160, L = 36, R = 8, T = 8, B = 24;
  const max = Math.max(100, ...data.map(d => d.xp));
  const top = Math.ceil(max / 100) * 100;
  const x = (i: number) => L + (i / (data.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.xp).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const avg = Math.round(data.reduce((n, d) => n + d.xp, 0) / data.length);
  return (
    <figure className="chart" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`XP per day for 30 days, average ${avg}`}>
        {[0, 0.5, 1].map(f => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} stroke="var(--line)" />
            <text x={0} y={y(top * f) + 4} className="chart-l">{Math.round(top * f)}</text>
          </g>
        ))}
        <path d={area} fill="var(--accent)" fillOpacity="0.08" />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(data.length - 1)} cy={y(data[data.length - 1].xp)} r="4" fill="var(--accent)" />
        <text x={L} y={H - 4} className="chart-l">{fmtDay(data[0].day)}</text>
        <text x={W - R} y={H - 4} textAnchor="end" className="chart-l">Today</text>
      </svg>
      <figcaption className="t3 small">Average {avg} XP a day over 30 days</figcaption>
    </figure>
  );
}

function Heat({ s, weeks }: { s: State; weeks: number }) {
  const day = today(s, Date.now());
  const cells = heatmap(s, day, weeks);
  const year = weeks > 26;
  const scroller = useRef<HTMLDivElement>(null);
  // the latest week is the one people look for: start scrolled to the end
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, [weeks]);
  return (
    <div className="heat-wrap">
      <div className="heat-scroll" ref={scroller}>
        <div className={cx('heat', year && 'heat-year')} style={{ gridTemplateColumns: year ? `repeat(${weeks}, 12px)` : `repeat(${weeks}, minmax(0, 1fr))` }} role="img"
          aria-label={`${cells.filter(c => c.status === 'clear').length} clears in the last ${weeks} weeks`}>
          {cells.map(c => <i key={c.day} className={'h-' + c.status} title={`${fmtDay(c.day)}: ${c.status}`} />)}
        </div>
      </div>
      <div className="heat-key t3 small"><i className="h-clear" />Cleared<i className="h-held" />Protected<i className="h-rest" />Rest<i className="h-miss" />Missed</div>
    </div>
  );
}

function TitlePicker({ s, onClose }: { s: State; onClose: () => void }) {
  const owned = titles(s);
  return (
    <Sheet title="Titles" onClose={onClose}>
      <ul className="list">
        {owned.map(t => (
          <li key={t} className="li">
            <button type="button" className="grow li-btn li-text" onClick={() => { update(d => { d.player.title = t; }); onClose(); }}>{t}</button>
            {s.player.title === t && <Check size={16} strokeWidth={2} aria-label="Equipped" />}
          </li>
        ))}
        {ACHIEVEMENTS.filter(a => !s.unlocked[a.id]).map(a => (
          <li key={a.id} className="li li-locked">
            <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
            <span className="grow li-text">{a.title}<span className="t3 small"> · {a.desc}</span></span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export function Status() {
  const s = useGame();
  const [picking, setPicking] = useState(false);
  const [pay, setPay] = useState(false);
  const [sharing, setSharing] = useState(false);
  const now = Date.now();
  const day = today(s, now);
  const t = totals(s);
  const st = streaks(s, day);
  const nr = nextRank(s);
  const from = RANK_LEVEL[s.rank];
  const progress = nr ? Math.min(1, (t.level - from + t.into / t.need) / (RANK_LEVEL[nr] - from)) : 1;
  const trial = trialReady(s, t.level);
  const sum = summary(s, day);
  const deep = s.premium.active || s.peekUntil > now;
  const echoes = Object.entries(s.echoes);
  const share = async () => {
    setSharing(true);
    try {
      await shareFile(`license-${day}.png`, await licensePng(s, accentOf(s)), 'image/png', true);
    } catch {
      toast('[ Sharing was cancelled. ]');
    }
    setSharing(false);
  };

  return (
    <div className="page">
      <Top title={s.player.name} sub={s.player.title} />
      <div className="cols">
        <Win title="Status" className="status-win" meta={`Day ${diffDays(s.player.created, day) + 1}`}
          actions={<button type="button" className="icon-btn" aria-label="Share player license" disabled={sharing} onClick={share}><Share2 size={16} strokeWidth={1.5} /></button>}>
          <div className="status">
            <RankDial rank={s.rank} progress={progress} color="var(--accent)" />
            <div className="status-facts">
              <div><span className="t3 small">Level</span><b className="status-lv num">{t.level}</b></div>
              <dl className="facts">
                <dt>Job</dt><dd>{jobName(s)}</dd>
                <dt>Title</dt><dd><button type="button" className="link" onClick={() => setPicking(true)}>{s.player.title}</button></dd>
                <dt>Streak</dt><dd className="num">{st.current} days <span className="t3">· best {st.best}</span></dd>
                <dt>Next rank</dt><dd>{nr ? (trial ? `${trial}-rank trial ready` : `${nr} at level ${RANK_LEVEL[nr]}`) : 'Highest rank'}</dd>
              </dl>
            </div>
          </div>
          <div className="win-body stack-s">
            <div className="row"><span className="t2 small grow">Level {t.level + 1}</span><span className="mono small t2">{fmt(t.into)} / {fmt(t.need)} XP</span></div>
            <Bar value={t.into} max={t.need} label="XP to next level" />
            {!s.job && <p className="t3 small">Job: none. At level 10 the System assigns a job from your strongest stat.</p>}
          </div>
        </Win>

        <Win title="Stats" meta={`${fmt(t.xp)} XP total`}>
          <div className="stats">
            <Radar stats={t.stats} color="var(--accent)" />
            <ul className="stat-list">
              {STAT_KEYS.map(k => {
                const g = statGain(s, day, k);
                return (
                  <li key={k}>
                    <span className="mono stat-k" style={{ color: STAT_COLOR[k] }}>{STATS[k].short}</span>
                    <span className="grow"><span className="t1">{STATS[k].name}</span><span className="t3 small block">{s.job === k ? `${CLASSES[k][0]} affinity · ` : ''}{STATS[k].desc}</span></span>
                    <span className="stat-v num">{t.stats[k]}</span>
                    <span className="mono small t3 w-gain">{g ? `+${g}` : '—'}</span>
                  </li>
                );
              })}
            </ul>
            <p className="t3 small">XP gained in the last 7 days on the right. Stats grow with the square root of their XP, so early levels come fast and later ones take real volume.</p>
          </div>
        </Win>

        <Win title="Echoes" meta={`${echoes.length} held`}>
          {echoes.length ? (
            <ul className="echoes">
              {echoes.map(([id, e]) => {
                const cur = habitStreak(s, id, day);
                const tier = echoTier(e.best);
                const ti = ECHO_TIERS.findIndex(x => x.name === tier?.name);
                return (
                  <li key={id} className="echo">
                    <Sigil seed={id} tier={ti} color="var(--accent)" />
                    <span className="t1 small echo-name">{e.name}</span>
                    <span className="t3 small mono">{tier?.name} · {cur}d</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty title="No echoes yet">Keep any habit unbroken for 21 days and the System extracts it as an echo. Research on habit formation puts the median time to automatic at 66 days.</Empty>
          )}
        </Win>

        <Win title="Records" meta={sum.rate30 === null ? undefined : `${sum.rate30}% cleared, last 30 days`}>
          <div className="win-body stack">
            <div className="figures">
              <div><span className="t3 small">Daily clears</span><b className="num">{fmt(sum.clears)}</b></div>
              <div><span className="t3 small">Focus</span><b className="num">{Math.floor(sum.focus / 60)}h {sum.focus % 60}m</b></div>
              <div><span className="t3 small">Side quests</span><b className="num">{fmt(sum.quests)}</b></div>
              <div><span className="t3 small">Gates</span><b className="num">{fmt(sum.gates)}</b></div>
            </div>
            <XpChart data={xpByDay(s, day, 30)} />
            <Heat s={s} weeks={deep ? 52 : 12} />
          </div>
        </Win>

        <Win title="Insights" meta={deep ? (s.premium.active ? 'Ascendant' : 'Open for 24 hours') : 'Locked'}>
          {deep ? <Insights s={s} /> : (
            <div className="win-body stack">
              <p className="t2 small">Patterns from your own logs: your strongest weekday, the effect of sleep on your clear rate, your weakest objective and a forecast for your next rank.</p>
              <div className="row wrap">
                {adLeft(s, 'peek', day) > 0 && (
                  <button type="button" className="btn btn-sm" onClick={() => rewarded('peek', (d, n) => { d.peekUntil = n + 24 * 3600e3; })}>
                    <Clapperboard size={16} strokeWidth={1.5} />Open for 24 hours
                  </button>
                )}
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPay(true)}>Always open with Ascendant</button>
              </div>
            </div>
          )}
        </Win>
      </div>
      {picking && <TitlePicker s={s} onClose={() => setPicking(false)} />}
      {pay && <Paywall onClose={() => setPay(false)} reason="Insights and a full year of records" />}
    </div>
  );
}

function Insights({ s }: { s: State }) {
  const list = insights(s, Date.now());
  if (!list.length) return <Empty title="Not enough data yet">Insights appear after about two weeks of logs. Logging your condition each morning unlocks the sleep and energy ones.</Empty>;
  return (
    <ul className="insights">
      {list.map(i => (
        <li key={i.label}>
          <span className="t3 small">{i.label}</span>
          <b className={cx('ins-v')}>{i.value}</b>
          <span className="t2 small">{i.detail}</span>
        </li>
      ))}
    </ul>
  );
}
