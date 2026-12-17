import { Hourglass, ListTodo, ScrollText, Store, UserRound } from 'lucide-react';
import { useEffect } from 'react';
import { APP_NAME } from './lib/config';
import { RANK_COLOR, THEMES } from './lib/content';
import { claimable, dailyDone, isRestDay, offers, State, today } from './lib/engine';
import { go, Route, useBooted, useGame, useRoute, useToasts } from './lib/store';
import { dayBounds } from './lib/time';
import { Awaken } from './screens/Awaken';
import { Dungeon } from './screens/Dungeon';
import { Notices } from './screens/Notices';
import { Quests } from './screens/Quests';
import { Settings } from './screens/Settings';
import { Shop } from './screens/Shop';
import { Status } from './screens/Status';
import { Today } from './screens/Today';
import { cx, useNow } from './ui/kit';

const NAV: { id: Route; label: string; Icon: typeof ScrollText }[] = [
  { id: 'today', label: 'Today', Icon: ScrollText },
  { id: 'quests', label: 'Quests', Icon: ListTodo },
  { id: 'dungeon', label: 'Dungeon', Icon: Hourglass },
  { id: 'status', label: 'Status', Icon: UserRound },
  { id: 'shop', label: 'Shop', Icon: Store },
];

export function accentOf(s: State) {
  const th = THEMES.find(t => t.id === s.settings.theme);
  const usable = th && (th.premium ? s.premium.active : s.themes.includes(th.id));
  return (usable && th.accent) || RANK_COLOR[s.rank];
}

/** The signature: a hairline across the top edge that burns down with the System day. */
function Fuse({ s }: { s: State }) {
  const now = useNow(15000);
  const { start, end } = dayBounds(now, s.settings.resetHour);
  const left = (end - now) / (end - start);
  const day = today(s, now);
  const safe = !!s.days[day]?.cleared || isRestDay(s, day) || s.daily.length === 0;
  const danger = !safe && end - now < 3 * 3600e3;
  return (
    <div className="fuse" aria-hidden="true">
      <i className={cx(safe && 'safe', danger && 'danger')} style={{ transform: `scaleX(${left})` }} />
    </div>
  );
}

function Toasts() {
  const list = useToasts();
  return <div className="toasts" role="status" aria-live="polite">{list.map(t => <p key={t.id} className="toast">{t.text}</p>)}</div>;
}

export default function App() {
  const booted = useBooted();
  const s = useGame();
  const route = useRoute();
  // Sheets and notices are portaled to <body>, so theme state lives on the root element.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--rank', accentOf(s));
    root.classList.toggle('no-motion', s.settings.motion === 'reduce');
    root.toggleAttribute('data-alert', !!s.penalty && s.ready);
  }, [s]);
  if (!booted) return null;
  if (!s.ready) return <><Awaken /><Toasts /></>;
  const now = Date.now(), day = today(s, now);
  const due = !dailyDone(s, day);
  const ready = claimable(s, day);
  const deal = offers(s, now).length > 0;
  return (
    <div className="app">
      <Fuse s={s} />
      <nav className="nav" aria-label="Main">
        <span className="brand">{APP_NAME}</span>
        {NAV.map(({ id, label, Icon }) => (
          <button key={id} type="button" className={cx('nav-i', route === id && 'on')} aria-current={route === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
            <span>{label}</span>
            {id === 'today' && due && route !== 'today' && <i className="nav-dot" aria-label="Daily quest open" />}
            {id === 'quests' && ready > 0 && <b className="nav-n" aria-label={`${ready} rewards to claim`}>{ready}</b>}
            {id === 'shop' && deal && route !== 'shop' && <i className="nav-dot" aria-label="Limited offer" />}
          </button>
        ))}
      </nav>
      <main className="main" key={route}>
        {route === 'today' && <Today />}
        {route === 'quests' && <Quests />}
        {route === 'dungeon' && <Dungeon />}
        {route === 'status' && <Status />}
        {route === 'shop' && <Shop />}
        {route === 'settings' && <Settings />}
      </main>
      <Notices />
      <Toasts />
    </div>
  );
}
