// Rewarded ads (AdMob) and the premium plan (RevenueCat). Both degrade to safe no-ops.
import { AdMob, AdmobConsentStatus } from '@capacitor-community/admob';
import { Purchases, PurchasesPackage } from '@revenuecat/purchases-capacitor';
import { CAN_BUY, ENTITLEMENT, native, platform, RC_KEY, REWARDED_ID, ADS_ARE_TEST } from './config';

/* ---------- rewarded ads ---------- */

// India's DPDP Act s.9(3) bars targeted ads aimed at under-18s from 13 May 2027, and the app never asks an age,
// so every ad is non-personalised. Lower eCPM, no age gate, no children's data.
const AD = { adId: REWARDED_ID, isTesting: ADS_ARE_TEST, npa: true };

let adsReady: Promise<boolean> | null = null;
let loaded = false;

/** Consent first (UMP covers GDPR and US states), then ATT on iOS, then the SDK. */
export function initAds() {
  if (!native) return Promise.resolve(false);
  adsReady ??= (async () => {
    try {
      const info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
      if (platform === 'ios') {
        const t = await AdMob.trackingAuthorizationStatus();
        if (t.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
      }
      await AdMob.initialize({ initializeForTesting: ADS_ARE_TEST });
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
  AdMob.prepareRewardVideoAd(AD)
    .then(() => { loaded = true; })
    .catch(() => { loaded = false; });
}

export async function privacyOptions() {
  if (!native) return;
  await AdMob.showPrivacyOptionsForm().catch(() => {});
}

/** Resolves true only when the player watched long enough to earn the reward. */
export async function watchAd(): Promise<'rewarded' | 'skipped' | 'unavailable'> {
  if (!native) {
    // Browser preview: simulate a short ad so the flow can be tested.
    await new Promise(r => setTimeout(r, 900));
    return 'rewarded';
  }
  if (!(await initAds())) return 'unavailable';
  try {
    if (!loaded) await AdMob.prepareRewardVideoAd(AD);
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
export function initPurchases(onChange: (active: boolean) => void) {
  if (!native || !CAN_BUY) return Promise.resolve(false);
  rcReady ??= (async () => {
    try {
      await Purchases.configure({ apiKey: RC_KEY! });
      await Purchases.addCustomerInfoUpdateListener(info => onChange(!!info.entitlements.active[ENTITLEMENT]));
      const { customerInfo } = await Purchases.getCustomerInfo();
      onChange(!!customerInfo.entitlements.active[ENTITLEMENT]);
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
