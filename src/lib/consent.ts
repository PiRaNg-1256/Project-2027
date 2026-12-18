// Who may be shown which ads. Pure, so the rules are testable without a phone.
import type { Settings, State } from './engine';

export type AdChoice = Exclude<Settings['ads'], ''>;

// shortcut: the device time zone stands in for the country (India has one zone), upgrade to the store's region if it misfires
export const inIndia = () => ['Asia/Kolkata', 'Asia/Calcutta'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone);

/**
 * India (DPDP Act 2023): the ad SDK processes personal data, so players opt in on the app's own notice first (s.5, s.6),
 * and under-18s get no ads at all, since s.9(1) needs a parent's verifiable consent this app has no way to collect.
 * Elsewhere: personalised from 18, non-personalised below; Google's own form covers GDPR and US states.
 */
export function adMode(age: number, choice: Settings['ads'], india = inIndia()): AdChoice {
  if (!india) return age >= 18 ? 'personal' : 'basic';
  return age >= 18 && choice ? choice : 'off';
}

/** No ad may play and premium isn't there to grant the reward directly: hide every ad offer. */
export const adsOff = (s: State) => !s.premium.active && adMode(s.player.age, s.settings.ads) === 'off';
