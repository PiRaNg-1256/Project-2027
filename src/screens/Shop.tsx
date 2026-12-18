import { Check, Clock, Lock, Plus, Shield, Snowflake, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CAN_BUY, platform } from '../lib/config';
import { PrivacyLink } from './Privacy';
import { FREEZE_DAYS, PACKS, packWorth, SHOP, THEMES } from '../lib/content';
import { BOX_ODDS, boxNotice, buy, offers, shieldCap, spend, today, totals, uid, useFreeze } from '../lib/engine';
import { buyPlan, packPrices, Plan, plans, restore } from '../lib/money';
import { purchasePack, setPremium, toast, update, useGame } from '../lib/store';
import { fmtDay } from '../lib/time';
import { AdButton, BoxArt, cx, Empty, fmt, Sheet, useNow, wait, Win } from '../ui/kit';
import { Top } from './Top';

const PERKS = [
  'No ads. Every reward boost is applied with one tap, up to 10 a day',
  'An extra random box on every season mission',
  'Villain arc and Monk mode',
  'Three streak shields every month, and room to hold five',
  'Two random boxes for each daily clear instead of one',
  'Insights and a full year of records',
  'Unlimited open gates (free players hold three)',
  'Crimson gate, Sovereign ivory and Abyss themes',
];

let priceCache: Promise<Record<string, string>> | null = null;
function usePrice(product: string) {
  const [p, setP] = useState('');
  useEffect(() => { void (priceCache ??= packPrices(PACKS.map(x => x.product))).then(m => setP(m[product] || '')); }, [product]);
  return p;
}

/** A pack on sale: real contents, its gold value at the merchant, and the real time it ends. */
export function OfferCard({ o }: { o: ReturnType<typeof offers>[number] }) {
  const now = useNow(1000);
  const price = usePrice(o.pack.product);
  const [busy, setBusy] = useState(false);
  const p = o.pack;
  return (
    <Win className="offer" title={p.name} meta={<span className="offer-t num"><Clock size={14} strokeWidth={2} aria-hidden="true" />{wait(o.until - now)}</span>}>
      <div className="offer-b">
        <BoxArt size={88} />
        <div className="stack-s grow">
          <ul className="offer-list">
            <li><b className="num">{fmt(p.gold)}</b> gold</li>
            <li><b className="num">{p.boxes}</b> random boxes</li>
            <li><b className="num">{p.shields}</b> streak shields</li>
            <li><b className="num">{p.freezes}</b> streak freezes</li>
          </ul>
          <p className="t3 small">{p.blurb}. Worth {fmt(packWorth(p))} gold at the merchant. {p.id === 'season' ? 'One per season' : 'One per player'}.</p>
        </div>
      </div>
      <div className="win-body offer-buy">
        {CAN_BUY
          ? <button type="button" className="btn btn-primary btn-claim" disabled={busy || !price} onClick={async () => { setBusy(true); await purchasePack(p.id); setBusy(false); }}>{busy ? 'Contacting the store' : price ? `Get it for ${price}` : 'Loading price'}</button>
          : <p className="t3 small">Purchases are not available in this version of the app.</p>}
      </div>
    </Win>
  );
}

export function Paywall({ onClose, reason }: { onClose: () => void; reason?: string }) {
  const [list, setList] = useState<Plan[] | null>(null);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void plans().then(p => {
      setList(p);
      setPick(p.find(x => /year/i.test(x.label))?.id || p[0]?.id || '');
    });
  }, []);
  const go = async () => {
    const plan = list?.find(p => p.id === pick);
    if (!plan) return;
    setBusy(true);
    const r = await buyPlan(plan);
    setBusy(false);
    if (r === 'active') { setPremium(true); toast('[ Ascendant. Welcome. ]'); onClose(); }
    else if (r === 'failed') toast('[ The purchase did not go through. You were not charged. ]');
  };
  return (
    <Sheet title="Ascendant" onClose={onClose}>
      <div className="stack">
        {reason && <p className="t2 small">{reason} is part of Ascendant.</p>}
        <ul className="perks">{PERKS.map(p => <li key={p}><Check size={16} strokeWidth={1.5} aria-hidden="true" />{p}</li>)}</ul>
        {!CAN_BUY ? <p className="t2 small">Purchases are not available in this version of the app.</p>
          : list === null ? <p className="t3 small">Loading plans</p>
          : !list.length ? <p className="t2 small">The store did not return any plans. Check your connection and try again.</p>
          : (
            <div className="plans" role="radiogroup" aria-label="Plan">
              {list.map(p => (
                <button type="button" role="radio" aria-checked={pick === p.id} key={p.id} className={cx('plan', pick === p.id && 'on')} onClick={() => setPick(p.id)}>
                  <span className="t1">{p.label}</span>
                  <span className="grow t3 small">{p.note}</span>
                  <span className="num t1">{p.price}</span>
                </button>
              ))}
            </div>
          )}
        {CAN_BUY && !!list?.length && <button type="button" className="btn btn-primary" disabled={busy || !pick} onClick={go}>{busy ? 'Contacting the store' : 'Continue'}</button>}
        {CAN_BUY && (
          <button type="button" className="link small" onClick={async () => {
            const ok = await restore();
            if (ok) setPremium(true);
            toast(ok ? '[ Purchase restored. ]' : '[ No active purchase found for this store account. ]');
          }}>Restore purchases</button>
        )}
        <p className="t3 small">Subscriptions renew automatically until cancelled in your app store account settings. Your quest data never leaves this device. <PrivacyLink className="link" />
          {platform === 'ios' && <> · <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noreferrer">Terms of use</a></>}</p>
      </div>
    </Sheet>
  );
}

function RewardForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [cost, setCost] = useState('100');
  return (
    <Sheet title="New reward" onClose={onClose}>
      <form className="stack" onSubmit={e => {
        e.preventDefault();
        const c = Math.round(Number(cost));
        if (!name.trim() || !(c > 0)) return toast('[ Give it a name and a price above 0. ]');
        update(s => { s.rewards.push({ id: uid(), name: name.trim(), cost: c }); });
        onClose();
      }}>
        <p className="t2 small">Price real treats in gold so you earn them first. A full daily clear pays about 30 to 90 gold.</p>
        <label className="field"><span className="field-l">Reward</span><input autoFocus value={name} maxLength={40} placeholder="New headphones" onChange={e => setName(e.target.value)} /></label>
        <label className="field"><span className="field-l">Price in gold</span><input inputMode="numeric" value={cost} onChange={e => setCost(e.target.value)} /></label>
        <button type="submit" className="btn btn-primary">Add reward</button>
      </form>
    </Sheet>
  );
}

export function Shop() {
  const s = useGame();
  const [pay, setPay] = useState(false);
  const [adding, setAdding] = useState(false);
  const [opening, setOpening] = useState(false);
  const t = totals(s);
  const cap = shieldCap(s);
  const open = () => {
    setOpening(true);
    setTimeout(() => { setOpening(false); update((d, n) => boxNotice(d, n, false)); }, 420);
  };
  const now = Date.now();
  const day = today(s, now);
  const redemptions = s.awards.filter(a => a.k.startsWith('spend:') && a.label.startsWith('Reward: ')).slice(-5).reverse();
  return (
    <div className="page">
      <Top title="Shop" sub={`${fmt(t.gold)} gold`} />
      <div className="cols">
        {offers(s, now).map(o => <OfferCard key={o.key} o={o} />)}
        <Win title="Inventory" className="inv-win">
          <div className="inv">
            <BoxArt opening={opening} />
            <div className="stack-s grow">
              <p><b className="inv-n num">{s.inv.boxes}</b> <span className="t2">random box{s.inv.boxes === 1 ? '' : 'es'}</span></p>
              <p className="t3 small">One for every daily clear. Odds: {BOX_ODDS.slice().reverse().map(o => <span key={o.tier} className={'odds odds-' + o.tier}>{o.tier} {Math.round(o.p * 100)}%</span>)}</p>
              <div className="row wrap">
                <button type="button" className="btn btn-primary btn-sm" disabled={s.inv.boxes < 1 || opening} onClick={open}>Open a box</button>
                <AdButton slot="box" grant={(d, n) => boxNotice(d, n, true)}>Bonus box</AdButton>
              </div>
            </div>
          </div>
          <div className="win-body row shield-row">
            <Shield size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="grow"><span className="t1">Streak shields</span><span className="t3 small block">Protect one missed day from the penalty</span></span>
            <span className="num t1">{s.inv.shields} <span className="t3">/ {cap}</span></span>
          </div>
          <div className="win-body row shield-row">
            <Snowflake size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="grow"><span className="t1">Streak freezes <span className="num t3">{s.inv.freezes}</span></span>
              <span className="t3 small block">{s.freezeTo >= day ? `Frozen through ${fmtDay(s.freezeTo, { weekday: 'long', month: 'short', day: 'numeric' })}` : `Protects the next ${FREEZE_DAYS} days in advance, for travel or illness`}</span></span>
            <button type="button" className="btn btn-sm" disabled={s.inv.freezes < 1} onClick={() => update((d, n) => { if (useFreeze(d, n)) toast(`[ Streak frozen for ${FREEZE_DAYS} days. ]`); })}>{s.freezeTo >= day ? 'Extend' : 'Use'}</button>
          </div>
        </Win>

        <Win title="Merchant">
          <ul className="list">
            <li className="li">
              <span className="grow li-text">Streak shield<span className="t3 small block">Hold at most {cap}</span></span>
              <button type="button" className="btn btn-sm" disabled={t.gold < SHOP.shield || s.inv.shields >= cap} onClick={() => update((d, n) => { if (buy(d, n, 'shield')) toast('[ Shield acquired. ]'); })}><span className="num">{SHOP.shield}</span> gold</button>
            </li>
            <li className="li">
              <span className="grow li-text">Streak freeze<span className="t3 small block">Covers {FREEZE_DAYS} days in a row</span></span>
              <button type="button" className="btn btn-sm" disabled={t.gold < SHOP.freeze} onClick={() => update((d, n) => { if (buy(d, n, 'freeze')) toast('[ Freeze acquired. ]'); })}><span className="num">{SHOP.freeze}</span> gold</button>
            </li>
            <li className="li">
              <span className="grow li-text">Random box</span>
              <button type="button" className="btn btn-sm" disabled={t.gold < SHOP.box} onClick={() => update((d, n) => { buy(d, n, 'box'); })}><span className="num">{SHOP.box}</span> gold</button>
            </li>
          </ul>
        </Win>

        <Win title="Rewards" meta="Real treats, bought with gold"
          actions={<button type="button" className="icon-btn" aria-label="Add reward" onClick={() => setAdding(true)}><Plus size={18} strokeWidth={1.5} /></button>}>
          {s.rewards.length ? (
            <ul className="list">
              {s.rewards.map(r => (
                <li key={r.id} className="li">
                  <span className="grow li-text">{r.name}</span>
                  <button type="button" className="icon-btn" aria-label={`Delete ${r.name}`} onClick={() => update(d => { d.rewards = d.rewards.filter(x => x.id !== r.id); })}><Trash2 size={16} strokeWidth={1.5} /></button>
                  <button type="button" className="btn btn-sm" disabled={t.gold < r.cost} onClick={() => update((d, n) => { if (spend(d, n, r.cost, 'Reward: ' + r.name)) toast(`[ ${r.name}: earned. Enjoy it. ]`); })}>
                    <span className="num">{fmt(r.cost)}</span> gold
                  </button>
                </li>
              ))}
            </ul>
          ) : <Empty title="No rewards">Add something you want, priced in gold.</Empty>}
          {!!redemptions.length && (
            <div className="win-body"><p className="t3 small">Recent: {redemptions.map(a => a.label.slice(8)).join(', ')}</p></div>
          )}
        </Win>

        <Win title="Themes" meta="Accent color across the app">
          <ul className="themes">
            {THEMES.map(th => {
              const owned = th.premium ? s.premium.active : s.themes.includes(th.id);
              const on = s.settings.theme === th.id;
              return (
                <li key={th.id}>
                  <button type="button" className={cx('theme', on && 'on')} aria-pressed={on} onClick={() => {
                    if (owned) return update(d => { d.settings.theme = th.id; });
                    if (th.premium) return setPay(true);
                    update((d, n) => { if (buy(d, n, th.id)) { d.settings.theme = th.id; } else toast('[ Not enough gold. ]'); });
                  }}>
                    <span className="swatch" style={{ background: th.accent || 'var(--rank)' }} />
                    <span className="grow">{th.name}</span>
                    <span className="t3 small mono">{on ? 'On' : owned ? 'Owned' : th.premium ? <Lock size={14} strokeWidth={1.5} aria-label="Ascendant" /> : `${th.cost} gold`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="win-body t3 small">Rank badges keep their own colors. Penalties turn everything red.</p>
        </Win>

        {!s.premium.active && (
          <Win title="Ascendant" className="asc-win">
            <div className="win-body stack">
              <ul className="perks">{PERKS.slice(0, 4).map(p => <li key={p}><Check size={16} strokeWidth={1.5} aria-hidden="true" />{p}</li>)}</ul>
              <button type="button" className="btn btn-primary" onClick={() => setPay(true)}>See plans</button>
            </div>
          </Win>
        )}
      </div>
      {pay && <Paywall onClose={() => setPay(false)} />}
      {adding && <RewardForm onClose={() => setAdding(false)} />}
    </div>
  );
}
