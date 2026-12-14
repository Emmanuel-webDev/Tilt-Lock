# Changelog

All notable milestones and changes to TiltLock will be documented here.

## [1.0.0-submission] - 2026-12-14

### Released
- Published Android `production` release APK (`versionCode 6`, 37.7 MB) on GitHub Release `v1.0.0-submission`.
- Verified live Park pipeline end-to-end against `https://tiltlock-server.vercel.app` (`/api/wallet/holdings` 200, `/api/swap/quote` 200, `/api/swap/build` 200, `VersionedTransaction.deserialize` OK).
- Wired GitHub Release APK link and demo video link into `README.md` and `docs/SUBMISSION.md`.

## [Unreleased]

### Added
- **Non-trade wallet activity documentation & pinning tests**:
  - Added 4 pure-logic pinning tests in `server/tests/metrics.test.ts` (transfer-like unpriced input, received token with no window buy/seed, SOL→USDC swap counted in `tradesLast60m` with 0 PnL, and parked sale of a losing token included in `loss24hUsd`).
  - Documented `"How TiltLock counts activity"` in `README.md` (explicitly marking unverified CoinGecko behaviors) and the cost basis rule in `docs/ARCHITECTURE.md`.
  - Added `"How TiltLock counts"` card with `accessibilityLabel` in `app/src/screens/Settings.tsx`.
- **P3 Outside-the-App Notification Shortcuts (Native)**:
  - Updated `GuardService.kt` so tapping the `"Close to your limit"` notification opens `tiltlock://home`, and added a single `"Park funds"` notification action opening `tiltlock://park` (no pause/snooze/disable action).
  - Updated the native `TYPE_APPLICATION_OVERLAY` view in `GuardService.kt` so hardware Back (`KeyEvent.KEYCODE_BACK`) and `"Take me home"` both dismiss the overlay and return to the Android home screen, matching `Overlay.tsx`.
- **P2 Brand Logo & Icons**:
  - Added source SVG `app/assets/brand/logo.svg` (soft `#E8E6F5` crescent moon on `#0D1424` rounded square with warm `#F6B93B` warning-tick dot) and reproducible generator `scripts/build-icons.mjs` using `@resvg/resvg-js`.
  - Rendered and wired `icon.png` (1024), `android-icon-foreground.png` (safe-zone adaptive icon on `#0D1424`), `splash-icon.png` (512), and `favicon.png` (48) in `app/app.config.ts`.
  - Updated `BrandMark` in `app/src/components/ui.tsx` to match the crescent-moon SVG and displayed it on `Connect.tsx` above `"TiltLock"` with the tagline `"Set it sober. Keep it honest."`.
- **P1 Night Theme, Fonts & Bottom Tab Navigation**:
  - Updated `app/src/theme/tokens.ts` to the calm night palette (`bg #0D1424`, `surface #151F36`, `raised #1E2B47`, `line #2A3A5C`, `moon #E8E6F5`, `glow #8E9BFF`) while keeping `ok`/`warn`/`trip` strictly semantic; updated `app/app.config.ts` (`userInterfaceStyle: 'dark'`) and `StatusBar style="light"`.
  - Installed Fraunces (display headlines, greetings, overlay messages) and Manrope (UI text), holding splash via `expo-splash-screen` with a 2.5s safe fallback to system fonts; big numeric displays keep the system font with `tabular-nums` for reliable alignment.
  - Added `@react-navigation/bottom-tabs` with **Home**, **Trades**, **Guard** (combined Guarded Apps + Limits in `app/src/screens/Guard.tsx`), and **Settings** tabs; kept **Overlay** and **Park** as full-screen modals outside tabs; wired deep links `tiltlock://home`, `tiltlock://trades`, `tiltlock://guard`, `tiltlock://settings`, `tiltlock://park`, and `tiltlock://overlay`.
  - Updated `Dashboard.tsx` with Fraunces greeting, calm status line, and next-unlock countdown banner when locked out; anchored primary actions at the bottom for one-handed use across screens; honoured Reduce Motion in `LivePulse` and `ScanningCard`.
- **P0 / P0b Calm Night Overlay**:
  - Time-aware overlay copy engine (`app/src/core/copy.ts`) with local day phases (`lateNight`, `earlyMorning`, `midday`, `evening`, `night`), deterministic seeded selection, no-immediate-repeat tracking, rule-specific copy (`loss`, `streak`, `swaps`, `lockout`), Dashboard greeting (`getGreeting`), and lockout countdown (`formatCountdown`).
  - Unit tests (`app/tests/copy.test.ts`) covering all 10 local phase boundaries, determinism, no immediate repeat, and placeholder completeness.
  - Restyled `app/src/screens/Overlay.tsx` with calm `#0D1424` navy base + low-opacity phase gradient, 4s-in / 4s-out native-driver breathing circle (static when Reduce Motion is on), lockout countdown pill, thumb-zone primary **"Take me home"** action, secondary **"Park my funds"** and **"Lock me out until morning"**, quiet **"Continue anyway"** (30s wait + phrase), and gentle haptics (`expo-haptics` with safe fallback) on lockout and park success.
  - Time-based greeting and lockout countdown banner on `Dashboard.tsx`, refreshed on `AppState` resume.
- Live CoinGecko `/balances` contract regression test (`server/tests/coingecko.test.ts`).
- Deployed `tiltlock-server` to Vercel production (`https://tiltlock-server.vercel.app`) with verified `/api/health`, `/api/tilt/status`, `/api/wallet/holdings`, and `/api/seeker/challenge` endpoints.
- Wired `EXPO_PUBLIC_API_BASE_URL=https://tiltlock-server.vercel.app` into `app/eas.json` build profiles.

### Fixed
- Fixed MWA `-1 / authorization request failed` on Phantom / MWA 2.0 by authorizing and signing the Seeker challenge inside a single `transact()` session (`connectAndVerifySingleSession`) and adding `authorizeWithFallback` for stale `auth_token`s in `app/src/wallet/mwa.ts` and `app/src/screens/Connect.tsx`.
- Ported the calm night overlay redesign and time-of-day copy (`OverlayCopy.kt`) directly into the native `TYPE_APPLICATION_OVERLAY` view in `GuardService.kt` (phase vertical gradient over `#0D1424`, 4s-in/4s-out breathing circle honouring Reduce Motion, local-time headline/subline with no-repeat tracking in `GuardPrefs.kt`, lockout countdown pill, thumb-zone **"Take me home"**, **"Park my funds"** → `tiltlock://park`, **"Lock me out until morning"** with haptic confirm, and **"Continue anyway"** → `tiltlock://overlay`).
- Excluded quote-to-quote swaps (`WSOL`, `USDC`, `USDT` in both legs) from `tradesLast60m` in `server/src/metrics.ts` (with 4 unit tests in `server/tests/metrics.test.ts` and updated `README.md` limitation note: SOL day-trading via USDC is not flagged for overtrading).
- Converted `server/` relative imports from `.ts` to `.js` (`NodeNext` resolution) so Vercel Node ESM serverless functions resolve compiled modules cleanly.

### Still Open
- Build first TiltLock preview APK (`v0.4.0-first-apk`) and run full physical-device walkthrough (Fake Wallet connect+sign, permissions, guarded apps, Simulate tilt, native Kotlin overlay, Park).
- Final submission pass, screenshots, demo video, and `v1.0.0-submission`.

## [0.3.0-empty-state] - 2026-12-10

### Added
- Empty-wallet Dashboard state ("No trades found for this wallet yet" with "Load sample data" button) while keeping the connected wallet active.
- Separate `sampleData` store flag (`app/src/core/sampleState.ts`, `app/src/state/store.ts`) independent of `demoMode`, enabling Simulate tilt and clear sample-data banners across Dashboard, Trades, Overlay, and Park.
- Unit tests (`app/tests/sampleState.test.ts`) covering empty-wallet detection, `sampleData` vs `demoMode` flags, `Simulate tilt` gating, and banner labels.

## [0.2.0-wallet-flow] - 2026-12-10

### Added
- Connect-and-sign flow (`app/src/core/connectFlow.ts`, `app/src/screens/Connect.tsx`): immediately requests MWA `signMessages` on `/api/seeker/challenge` and verifies via `/api/seeker/verify` after `authorize` succeeds.
- Non-blocking fallback when server is unreachable or signing fails: displays clear error, **Retry signing**, and **Continue without verification**.
- Unit tests (`app/tests/connectFlow.test.ts`) covering signature extraction, happy path, unreachable server fallback, retry reuse, and connect rejection.

### Fixed
- Removed relative `icon: 'favicon.ico'` from MWA `IDENTITY` in `app/src/wallet/mwa.ts` to avoid URI validation issues in mobile wallets.

## [0.1.0-scaffold] - 2026-12-10

### Added
- Re-scaffolded `app/` onto the official Solana Mobile `expo-web3js-minimal` template (`polyfill.js`, `metro.config.js`, Expo SDK 58, React 19.3, RN 0.88.2, assets).
- Verified unmodified template MWA connect + sign message on physical Android device via EAS development build (`0d509757-aa46-49a5-85d6-e65205f8e761`).
- Verified `modules/tilt-guard` local Android autolinking, `expo prebuild --no-install`, `expo-doctor` (20/20), `tsc --noEmit`, and `npm test` (6/6).
- Secret scanning script (`scripts/check-secrets.sh`) and CI `secret-scan` job.
- Dated engineering progress log in `docs/PROGRESS.md`.

### Fixed
- Guarded `ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE` in `GuardService.kt` behind `Build.VERSION_CODES.UPSIDE_DOWN_CAKE` (API 34+).
- `.gitignore` ignores `/app/android/` and `/app/ios/` so `app/modules/tilt-guard/android/` is tracked in git.
- Updated `@solana/kit` in `server/package.json` to `^5.0.0` to satisfy `@solana-mobile/skr-genesis-token@1.0.1` peer dependency.
