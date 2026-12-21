# Building and publishing Project 2027

Everything needed to run, build and ship the app. What the app is lives in [README.md](README.md).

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

For testing on your phone (always Google's test ads, so tapping them is safe):

```bash
npm run sync
```

```bash
npx cap open android
```

On the phone: Settings › About phone, tap **Build number** (on Vivo, **Software version**) seven times, then turn on **USB debugging** in Developer options (Xiaomi, Vivo and Oppo also need **Install via USB**). Plug it in, allow the prompt, pick the phone in Android Studio's device list and press **Run**.

No laptop needed for a quick test: every push to `main` builds a test APK (Google's test ads, `.github/workflows/apk.yml`) at https://github.com/PiRaNg-1256/Project-2027/releases/tag/test-apk. Open it on the phone, download `project-2027-test.apk` and install it; later builds install over it and keep the data.

For a store upload only, build with your real ad ids, then in Android Studio: **Build > Generate Signed App Bundle** (AAB) for Play. Run `npm run sync` again afterwards, before you test on your phone again: never tap a real ad in your own app, or AdMob can close your account.

```bash
npm run release
```

 Keep the keystore and its passwords safe: losing them means you can never update the app (Play App Signing reduces this risk; turn it on).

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
   - **Android: done.** App id `ca-app-pub-6753547259209168~8994248522` is in `android/app/src/main/res/values/strings.xml`; the rewarded ad unit is in `.env.release`, which only `npm run release` reads. Publisher id: `pub-6753547259209168`.
   - **iOS: later.** Add the iOS app and a Rewarded ad unit, then put the app id in `ios/App/App/Info.plist` (`GADApplicationIdentifier`, still Google's test id) and the ad unit in `.env.release`.
   - **Privacy & messaging: done.** The European regulations (GDPR) message is published; it needs the privacy policy URL `https://pirang-1256.github.io/Project-2027/privacy.html` on each app. The US state regulations message is optional. Do **not** publish the IDFA explainer: Google shows Apple's tracking prompt right after it, which would bypass the app's adults-only rule. India has no Google message; the app shows its own consent screen there (`src/screens/AdConsent.tsx`).
   - Add the full SKAdNetwork list from Google's iOS quick-start guide to `Info.plist` (only Google's own id is there now).
   - `app-ads.txt` lives in the website repository `PiRaNg-1256/PiRaNg-1256.github.io`, served at `https://pirang-1256.github.io/app-ads.txt`. Set **Website** in both store listings to `https://pirang-1256.github.io`, because AdMob looks for the file at the root of that address. It holds `google.com, pub-6753547259209168, DIRECT, f08c47fec0942fa0`.
4. **RevenueCat** (premium purchases):
   - Create a project, connect Google Play (service account) and App Store Connect (in-app purchase key).
   - In the stores create a monthly and a yearly subscription and a one-time lifetime product. The web mock uses $2.99, $17.99 and $34.99.
   - In RevenueCat: entitlement id `premium`, attach all three products, and a current offering with the monthly, annual and lifetime packages.
   - Create three **one-time (consumable) products** for the packs: `pack_beginner`, `pack_starter`, `pack_season`. Attach them in RevenueCat too, outside any entitlement. The web mock prices them at $0.99, $4.99 and $2.99; set your real prices in the stores.
   - Put the public SDK keys in `.env.release` (`VITE_RC_ANDROID`, `VITE_RC_IOS`). With no key the premium purchase is hidden.
5. **Privacy policy.** It is written in `docs/privacy.html`, and the app links to `https://pirang-1256.github.io/Project-2027/privacy.html`. To put it online, open the repository's **Settings › Pages** and set the source to the `main` branch, `/docs` folder. Use the same address in both store listings. The app shows the same file in **Settings › Privacy policy**, the paywall and the age step, so the web page and the app never disagree. Complaints go to kamicodex@gmail.com; use the same address as the developer email in Play Console and App Store Connect. Update the page whenever the app starts collecting something new.
6. **Store forms.** Play Data safety: declare device ids, app interactions and diagnostics as collected and shared for advertising (AdMob). Set the target audience to 13+ so the Families policy does not apply. The age question already tags players under 13 as child-directed in AdMob and serves under-18s non-personalised ads only (none at all in India). Apple App Privacy: the same, plus "Used to track you" if you request tracking.
7. **Accounts.** Google Play: $25 once. Personal developer accounts must run a closed test with at least 12 testers for 14 days before production. Apple Developer Program: $99 a year.

## Other Android stores

Upload the same signed build to Galaxy Store, Vivo, Xiaomi and Oppo. Premium goes through Google Play Billing, which works on any phone that has the Play Store, whichever store installed the app. Samsung's Galaxy Store accepts third-party billing (it recommends, but does not require, Samsung's own). The package must also be published on Google Play with the same products, because that is where the purchases live.

Mainland China stores are a separate project: Google ads and Play Billing do not work there, and the stores require a local business entity and filings.

## Money: how it is designed

Ads are **rewarded only**: a player taps a button to watch one, and nothing ever pops up by itself. Ads never pay out XP, so levels still mean real work.

| Rewarded ad | Grants | Limit |
|---|---|---|
| Boost | Multiplies a reward's gold and boxes by the ×1.5, ×2 or ×3 shown on the button | 10 per day |
| Appeal | Cancels the penalty for one missed day | 1 per 7 days |
| Bonus box | One random box | 1 per day |
| Another | Rerolls the hidden quest | 2 per day |
| Insights | Opens insights for 24 hours | 1 per day |

**Ascendant** (premium, monthly, yearly or lifetime) removes the ads: boosts apply with one tap within the same daily limit. It also adds a box to every season mission, the Villain arc and Monk mode, 3 streak shields a month (hold up to 5), two boxes per clear, full insights and a year of records, unlimited gates and three extra themes.

**Packs** are one-time purchases that appear for a limited, real window: the Beginner pack in the first 72 hours, the Starter pack for 48 hours after reaching level 5, and a Season pack in the first 7 days of every month (one per season). Each is granted once per store transaction, so a crash or a restore never pays twice.

**Personalised ads** go only to players who give an age of 18 or more. Under 18, or before an age is given, ads are non-personalised; under 13 they are also tagged child-directed with a General rating. India's DPDP Rules ban targeted ads at under-18s from 13 May 2027, and this already complies. A changed age applies to ads from the next launch.

What to expect, from published 2026 benchmarks (not guarantees):

- US rewarded video pays roughly $16 to $20 per 1,000 views; other regions far less (around $3 to $9). Sources disagree by up to 2×. Non-personalised ads pay less than these; Google does not publish by how much.
- At a blended $8 per 1,000 and 1.5 ads per active user a day: 1,000 daily users ≈ $12 a day ≈ $360 a month. Ads only pay at scale.
- Freemium apps convert a median 2.1% of users to paid by day 35, so the subscription and packs matter more than the ads in high-income countries.

Sources: [Playio rewarded ad benchmarks 2026](https://blog.playio.co/rewarded-ad-benchmarks-2026), [Playio eCPM benchmarks 2026](https://blog.playio.co/mobile-game-ecpm-benchmarks-2026), [RevenueFlex app ad revenue benchmarks 2026](https://revenueflex.com/blog/app-ad-revenue-benchmarks-2026), [RevenueCat State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/).

## Code map

- `src/lib/content.ts`: tracks, the objective library, side quest pools, arcs, season missions and packs.
- `src/lib/engine.ts`: the whole game: days, rollover, penalties, XP, ranks, boxes, boosts, arcs, seasons, packs, nutrition, ad limits. Pure functions, tested in `engine.test.ts`.
- `src/lib/store.ts`: state, saving, the day clock and app lifecycle.
- `src/lib/device.ts`: two-slot save file (a crash mid-write never loses data), notifications, haptics, sound, sharing.
- `src/lib/money.ts`: AdMob rewarded ads with consent, RevenueCat purchases.
- `src/screens/`: one file per screen. `src/ui/kit.tsx`: shared components.
- `src/styles.css`: the design system. One layout adapts from phone (bottom bar) to tablet (rail) to desktop (sidebar) with container queries.
