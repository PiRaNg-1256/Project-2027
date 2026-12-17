# Project 2027

A daily-discipline app built around a "System" in the style of hunter-and-dungeon anime: it issues a daily quest, tracks stats and levels, hands out a penalty quest when you miss a day, and ranks you from E to S. One codebase (React + Capacitor) runs on Android phones and tablets, iPhone and iPad, and the web. All data stays on the device.

## What is in it

- **Daily quest**: up to 10 objectives (counted, timed or checkbox), each training a stat. Clear them all, then claim. Big countdown to the reset; configurable reset hour for night owls.
- **Penalty quest**: miss a day and the System issues one. Until it is cleared, XP is halved. A streak shield or one rewarded ad (once a week) can appeal a single missed day. Three or more missed days count as a return: no penalty, a fresh start.
- **Rest days** hold the streak. **Adaptive difficulty**: after a full week the System offers +10%; after a bad week, -15%.
- **Ranks E to S**: levels unlock a Rank Trial day (targets ×1.5); clear it to rank up. Job assigned at level 10 from your top stat.
- **Hidden quests** (small real-world challenges), **side quests** (one-time or weekly repeating, XP by rank), **gates** (big goals broken into steps).
- **Instant dungeon**: focus timer with a lockdown mode (screen stays on, leaving the app fails the run, +20% XP).
- **7-day login track**: gold and boxes that grow toward a day-7 chest. Miss a day and it restarts.
- **Random boxes with rarities** (common 65%, rare 25%, epic 8%, legendary 2%, shown in the shop), gold, shop, real-life rewards vault, themes, achievements that unlock titles, **echoes** (habits kept 21+ days become sigils).
- **Records**: XP chart, clear heatmap, condition log (energy, mood, sleep) and insights (best weekday, sleep vs clear rate, weakest objective, rank forecast). Weekly report.
- **Player license**: a shareable 1080×1350 card.
- Notifications (morning reminder, evening warning, dungeon end), haptics, sound, reduced motion, backup export and import.

## Requirements

- Node.js 24 or newer (the Capacitor 9 CLI refuses older versions)
- Android Studio for Android builds
- A Mac with Xcode for iOS builds, or a cloud Mac build service (Codemagic, Bitrise, GitHub Actions macOS runners)

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

In a desktop browser the ads are simulated and premium plans show mock prices, so every flow can be tried without a phone.

## Build for Android

```bash
npm run sync
```

```bash
npx cap open android
```

In Android Studio: **Build > Generate Signed App Bundle** (AAB) for Play. Keep the keystore and its passwords safe: losing them means you can never update the app (Play App Signing reduces this risk; turn it on).

## Build for iOS

On a Mac:

```bash
npm run sync
```

```bash
npx cap open ios
```

In Xcode: set your team under Signing & Capabilities, then **Product > Archive** and upload.

## Before the first store upload (only you can do these)

1. **App id: `io.github.pirang1256.project2027`.** It is the app's permanent, unique identifier in both stores (users never see it). It is a website address you control written backwards: your GitHub Pages address `pirang-1256.github.io` becomes `io.github.pirang1256`. It can never change after the first upload, so if you would rather use another domain, change it now in `capacitor.config.ts`, `android/app/build.gradle` and the Xcode bundle identifier.
2. **Name.** The app is called Project 2027. Play's intellectual-property policy lets rights holders take down apps that use their title or characters in the name, icon, listing or screenshots; the app itself uses only generic genre terms (System, hunter ranks, gates, dungeons, daily quest, penalty).
3. **AdMob** (admob.google.com):
   - Add the Android and iOS apps, then one **Rewarded** ad unit for each.
   - Put the app ids in `android/app/src/main/res/values/strings.xml` (`admob_app_id`) and `ios/App/App/Info.plist` (`GADApplicationIdentifier`). Both currently hold Google's public test ids.
   - Copy `.env.example` to `.env.production` and fill in the two ad unit ids. While they are empty the app shows Google's test ads, which is what you want during development.
   - In **Privacy & messaging**, publish a GDPR consent message and an IDFA explainer. The app already asks for consent on launch, but shows nothing until these messages exist.
   - Add the full SKAdNetwork list from Google's iOS quick-start guide to `Info.plist` (only Google's own id is there now).
   - Publish an `app-ads.txt` on the developer website you list in the store listing.
4. **RevenueCat** (premium purchases):
   - Create a project, connect Google Play (service account) and App Store Connect (in-app purchase key).
   - In the stores create a monthly and a yearly subscription and a one-time lifetime product. The web mock uses $2.99, $17.99 and $34.99.
   - In RevenueCat: entitlement id `premium`, attach all three products, and a current offering with the monthly, annual and lifetime packages.
   - Put the public SDK keys in `.env.production` (`VITE_RC_ANDROID`, `VITE_RC_IOS`). With no key the premium purchase is hidden.
5. **Privacy policy.** Host one (GitHub Pages is enough) and set `PRIVACY_URL` in `src/lib/config.ts`. It should say: data stays on the device, there is no account; AdMob collects device identifiers for ads; RevenueCat and the store process purchases.
6. **Store forms.** Play Data safety: declare device ids, app interactions and diagnostics as collected and shared for advertising (AdMob). Set the target audience to 13+ so the Families policy does not apply. Apple App Privacy: the same, plus "Used to track you" if you request tracking.
7. **Accounts.** Google Play: $25 once. Personal developer accounts must run a closed test with at least 12 testers for 14 days before production. Apple Developer Program: $99 a year.

## Other Android stores

Upload the same signed build to Galaxy Store, Vivo, Xiaomi and Oppo. Premium goes through Google Play Billing, which works on any phone that has the Play Store, whichever store installed the app. Samsung's Galaxy Store accepts third-party billing (it recommends, but does not require, Samsung's own). The package must also be published on Google Play with the same products, because that is where the purchases live.

Mainland China stores are a separate project: Google ads and Play Billing do not work there, and the stores require a local business entity and filings.

## Why people come back (and what is deliberately left out)

| Part | What it uses |
|---|---|
| Streak flame in the top bar, hotter at 7, 30 and 100 days; pulses red in the last 3 hours if the quest is open | Loss aversion: a long streak is something to protect |
| Level ring, "Clearing this levels you up" | Goal gradient: effort rises as the finish gets close |
| Daily quest countdown and objective counter | Real deadline and visible open loops |
| 7-day login track | Escalating daily reward, restarts after a missed day |
| Random boxes with rarities, flash and sound for epic and legendary | Variable rewards, with odds published |
| Penalty quest and red alert state | The cost of skipping is visible and immediate |
| Level up, rank up, job change overlays | Celebration at every milestone |
| Rewarded ads after a clear, a dungeon or a miss | Offered when motivation is highest, always optional |

Left out on purpose, because store and ad policies ban them and they get apps and AdMob accounts removed: forced or disguised ads, pre-ticked tracking consent, hidden subscription terms or hard cancellation, fake countdowns on offers and fake user counts.

## Money: how it is designed

Ads are **rewarded only**, always opt-in, and never pay out progress (no XP or levels for ads), so the System stays honest:

| Rewarded ad | Grants | Limit |
|---|---|---|
| Appeal | Cancels the penalty for one missed day | 1 per 7 days |
| Bonus box | One random box | 1 per day |
| Double gold | Doubles the daily clear gold | 1 per day |
| Double loot | Doubles a dungeon's gold | 2 per day |
| Another | Rerolls the hidden quest | 2 per day |
| Insights | Opens insights for 24 hours | 1 per day |

**Ascendant** (premium) grants the same bonuses without ads and within the same limits, plus 3 streak shields a month (hold up to 5), two boxes per clear, full insights and a year of records, unlimited gates and three extra themes.

What to expect, from published 2026 benchmarks (not guarantees):

- US rewarded video pays roughly $16 to $20 per 1,000 views; other regions far less (around $3 to $9). Sources disagree by up to 2×.
- At a blended $8 per 1,000 and 1.5 ads per active user a day: 1,000 daily users ≈ $12 a day ≈ $360 a month. Ads only pay at scale.
- Freemium apps convert a median 2.1% of users to paid by day 35, so the subscription matters more than the ads in high-income countries.

Sources: [Playio rewarded ad benchmarks 2026](https://blog.playio.co/rewarded-ad-benchmarks-2026), [Playio eCPM benchmarks 2026](https://blog.playio.co/mobile-game-ecpm-benchmarks-2026), [RevenueFlex app ad revenue benchmarks 2026](https://revenueflex.com/blog/app-ad-revenue-benchmarks-2026), [RevenueCat State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/).

## Code map

- `src/lib/engine.ts`: the whole game: days, rollover, penalties, XP, ranks, boxes, ad limits. Pure functions, tested in `engine.test.ts`.
- `src/lib/store.ts`: state, saving, the day clock and app lifecycle.
- `src/lib/device.ts`: two-slot save file (a crash mid-write never loses data), notifications, haptics, sound, sharing.
- `src/lib/money.ts`: AdMob rewarded ads with consent, RevenueCat purchases.
- `src/screens/`: one file per screen. `src/ui/kit.tsx`: shared components.
- `src/styles.css`: the design system. One layout adapts from phone (bottom bar) to tablet (rail) to desktop (sidebar) with container queries.
