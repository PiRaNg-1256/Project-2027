// Rewarded ads (AdMob) and the premium plan (RevenueCat). Both degrade to safe no-ops.
import { AdMob, AdmobConsentStatus, MaxAdContentRating } from '@capacitor-community/admob';
import { PRODUCT_CATEGORY, Purchases, PurchasesPackage, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { CAN_BUY, ENTITLEMENT, native, platform, RC_KEY, REWARDED_ID, ADS_ARE_TEST } from './config';
import type { AdChoice } from './consent';

/* ---------- rewarded ads ---------- */

// The store sets what this player may get (consent.ts decides). 'off' means the SDK is never started, so no data
// leaves the phone. Unknown age counts as under 18; under 13 is also tagged child-directed for Google Play.
let age = 0;
let mode: AdChoice = 'basic';
export const configureAds = (a: number, m: AdChoice) => { age = a; mode = m; };
const adult = () => age >= 18;
const AD = () => ({ adId: REWARDED_ID, isTesting: ADS_ARE_TEST, npa: mode !== 'personal' });

let adsReady: Promise<boolean> | null = null;
let loaded = false;

/** Consent first (UMP covers GDPR and US states), then ATT on iOS, then the SDK. */
export function initAds() {
  if (!native || mode === 'off') return Promise.resolve(false); // not cached, so a later opt-in still starts it
  adsReady ??= (async () => {
    try {
      const info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: !adult() });
      if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
      if (platform === 'ios' && mode === 'personal') { // only adults who may get personalised ads are asked to be tracked
        const t = await AdMob.trackingAuthorizationStatus();
        if (t.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
      }
      // shortcut: these tags are read once at start, so an age change applies from the next launch
      await AdMob.initialize({
        initializeForTesting: ADS_ARE_TEST, tagForUnderAgeOfConsent: !adult(), tagForChildDirectedTreatment: age > 0 && age < 13,
        maxAdContentRating: adult() ? undefined : age > 0 && age < 13 ? MaxAdContentRating.General : MaxAdContentRating.ParentalGuidance,
      });
      preload();
      return true;
    } catch {
      return false;
    }
  })();
  return adsReady;
}

function preload() {
  if (loaded) return;
  AdMob.prepareRewardVideoAd(AD())
    .then(() => { loaded = true; })
    .catch(() => { loaded = false; });
}

export async function privacyOptions() {
  if (!native) return;
  await AdMob.showPrivacyOptionsForm().catch(() => {});
}

/** Resolves true only when the player watched long enough to earn the reward. */
export async function watchAd(): Promise<'rewarded' | 'skipped' | 'unavailable'> {
  if (mode === 'off') return 'unavailable';
  if (!native) {
    // Browser preview: simulate a short ad so the flow can be tested.
    await new Promise(r => setTimeout(r, 900));
    return 'rewarded';
  }
  if (!(await initAds())) return 'unavailable';
  try {
    if (!loaded) await AdMob.prepareRewardVideoAd(AD());
    loaded = false;
    await AdMob.showRewardVideoAd();
    return 'rewarded';
  } catch (e) {
    return String((e as { code?: string })?.code || e).includes('CANCELLED') ? 'skipped' : 'unavailable';
  } finally {
    preload();
  }
}

/* ---------- premium ---------- */

let rcReady: Promise<boolean> | null = null;
export type Tx = { tx: string; product: string; at: string };
const txs = (info: { nonSubscriptionTransactions: { transactionIdentifier: string; productIdentifier: string; purchaseDate: string }[] }): Tx[] =>
  info.nonSubscriptionTransactions.map(t => ({ tx: t.transactionIdentifier, product: t.productIdentifier, at: t.purchaseDate }));

/** onTx receives every one-time purchase on the store account; the engine grants each transaction once. */
export function initPurchases(onChange: (active: boolean) => void, onTx: (list: Tx[]) => void) {
  if (!native || !CAN_BUY) return Promise.resolve(false);
  rcReady ??= (async () => {
    try {
      await Purchases.configure({ apiKey: RC_KEY! });
      await Purchases.addCustomerInfoUpdateListener(info => onChange(!!info.entitlements.active[ENTITLEMENT]));
      const { customerInfo } = await Purchases.getCustomerInfo();
      onChange(!!customerInfo.entitlements.active[ENTITLEMENT]);
      onTx(txs(customerInfo));
      return true;
    } catch {
      return false;
    }
  })();
  return rcReady;
}

export interface Plan { id: string; label: string; price: string; note: string; pkg?: PurchasesPackage }

export async function plans(): Promise<Plan[]> {
  if (!native) {
    return env.DEV ? [
      { id: 'monthly', label: 'Monthly', price: '$2.99', note: 'per month' },
      { id: 'annual', label: 'Yearly', price: '$17.99', note: 'per year, save 50%' },
      { id: 'lifetime', label: 'Lifetime', price: '$34.99', note: 'once' },
    ] : [];
  }
  if (!(await rcReady)) return [];
  try {
    const o = (await Purchases.getOfferings()).current;
    if (!o) return [];
    const names: Record<string, [string, string]> = { ANNUAL: ['Yearly', 'per year'], MONTHLY: ['Monthly', 'per month'], LIFETIME: ['Lifetime', 'once'] };
    const month = o.monthly?.product.price, year = o.annual?.product.price;
    // real saving from the store's own prices, never a made-up "was" price
    const save = month && year ? Math.round((1 - year / (month * 12)) * 100) : 0;
    return o.availablePackages.map(p => {
      const [label, note] = names[String(p.packageType)] || [p.product.title, ''];
      return { id: p.identifier, label, note: p.identifier === o.annual?.identifier && save > 0 ? `${note}, save ${save}%` : note, price: p.product.priceString, pkg: p };
    });
  } catch {
    return [];
  }
}

export async function buyPlan(plan: Plan): Promise<'active' | 'cancelled' | 'failed'> {
  if (!native) return env.DEV ? 'active' : 'failed';
  try {
    const r = await Purchases.purchasePackage({ aPackage: plan.pkg! });
    return r.customerInfo.entitlements.active[ENTITLEMENT] ? 'active' : 'failed';
  } catch (e) {
    return (e as { userCancelled?: boolean })?.userCancelled ? 'cancelled' : 'failed';
  }
}

export async function restore(): Promise<boolean> {
  if (!native || !(await rcReady)) return false;
  try {
    const { customerInfo } = await Purchases.restorePurchases();
    return !!customerInfo.entitlements.active[ENTITLEMENT];
  } catch {
    return false;
  }
}

const env = import.meta.env;

/* ---------- packs (one-time products) ---------- */

const products: Record<string, PurchasesStoreProduct> = {};
/** Store prices for the given product ids, as the store formats them. */
export async function packPrices(ids: string[]): Promise<Record<string, string>> {
  if (!native) return env.DEV ? { pack_beginner: '$0.99', pack_starter: '$4.99', pack_season: '$2.99' } : {};
  if (!(await rcReady)) return {};
  try {
    const { products: list } = await Purchases.getProducts({ productIdentifiers: ids, type: PRODUCT_CATEGORY.NON_SUBSCRIPTION });
    for (const p of list) products[p.identifier] = p;
    return Object.fromEntries(list.map(p => [p.identifier, p.priceString]));
  } catch {
    return {};
  }
}
export async function buyPack(product: string): Promise<Tx[] | 'cancelled' | 'failed'> {
  if (!native) return env.DEV ? [{ tx: 'dev-' + Date.now(), product, at: new Date().toISOString() }] : 'failed';
  const p = products[product];
  if (!p) return 'failed';
  try {
    const r = await Purchases.purchaseStoreProduct({ product: p });
    return txs(r.customerInfo);
  } catch (e) {
    return (e as { userCancelled?: boolean })?.userCancelled ? 'cancelled' : 'failed';
  }
}
