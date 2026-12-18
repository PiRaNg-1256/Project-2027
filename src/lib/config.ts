import { Capacitor } from '@capacitor/core';

export const APP_NAME = 'Project 2027';
export const platform = Capacitor.getPlatform(); // 'android' | 'ios' | 'web'
export const native = Capacitor.isNativePlatform();
export const env = import.meta.env;

/** Google's public test unit IDs. Real IDs come from .env.production (see .env.example). */
const TEST_REWARDED = { android: 'ca-app-pub-3940256099942544/5224354917', ios: 'ca-app-pub-3940256099942544/1712485313' };
export const REWARDED_ID =
  platform === 'ios' ? env.VITE_ADMOB_REWARDED_IOS || TEST_REWARDED.ios : env.VITE_ADMOB_REWARDED_ANDROID || TEST_REWARDED.android;
export const ADS_ARE_TEST = !(platform === 'ios' ? env.VITE_ADMOB_REWARDED_IOS : env.VITE_ADMOB_REWARDED_ANDROID);

export const RC_KEY = platform === 'ios' ? env.VITE_RC_IOS : env.VITE_RC_ANDROID;
export const ENTITLEMENT = 'premium';
// Play Billing works on any Android phone that has the Play Store, whichever store installed the app
export const CAN_BUY = native ? !!RC_KEY : env.DEV;

export const PRIVACY_URL = 'https://pirang-1256.github.io/Project-2027/privacy.html';
