# TiltLock Progress Log

Dated log of real engineering sessions, verification results, setbacks, and decisions.

## 2026-12-07

### Server setup & verification
- Initialized git repository and fixed `.gitignore` (`android/` → `/app/android/`) so the Kotlin native module under `app/modules/tilt-guard/android/` is tracked instead of ignored.
- Fixed peer dependency conflict in `server/package.json`: `@solana-mobile/skr-genesis-token@1.0.1` requires `@solana/kit >= 5.0.0` (bumped from `^2.0.0` to `^5.0.0`).
- Verified `server` unit tests (`npm test`: 11/11 passing, including `tests/seeker.test.ts`) and TypeScript (`npm run typecheck`: 0 errors).
- Verified `hasSeekerGenesisToken(createSolanaRpc(rpcUrl), address(wallet))` call shape against installed `@solana-mobile/skr-genesis-token@1.0.1`.
- Verified Jupiter `https://lite-api.jup.ag/swap/v1` returns HTTP 200 for both `/quote` and `/swap` without an API key.
- Created gitignored `server/.env` with generated `CHALLENGE_SECRET` (pending `COINGECKO_API_KEY` and `SOLANA_RPC_URL` for live CoinGecko smoke test).

### Tooling & Android toolchain check
- Installed official `solana-mobile` skills (7 skills) and `coingecko` skill globally; registered `coingecko` and `coingecko-docs` HTTP MCP servers.
- Ran `npx solana-mobile@latest doctor`: confirmed no local JDK 17+ or Android SDK/emulator is installed on this Windows machine, while `eas` CLI is available.
- **Decision**: Use EAS cloud builds (`development` and `preview` APK profiles) for Android builds and verify on a physical Android phone with the Fake Wallet, while running `npm test`, `tsc --noEmit`, `npx expo-doctor`, and `npx expo prebuild --no-install` locally before each EAS build.
- **Setback**: `npx solana-mobile@latest create` hit a `TypeError: fetch failed` connect timeout against `templates.solanamobile.com` / `raw.githubusercontent.com` on this network. Workaround: cloned the official `solana-mobile/templates` repository directly from GitHub (`mobile/expo-web3js-minimal`).
- Ran local checks on the unmodified `expo-web3js-minimal` template: `npm install` hit a transient `ECONNRESET`, succeeded on retry; `npx expo install --fix` aligned 4 minor/patch SDK versions; `tsc --noEmit` (0 errors), `npx expo-doctor` (20/20 passed), and `npx expo prebuild --platform android --no-install` all passed.
- Linked EAS project `@nze_21/expo-web3js-minimal` and started the pre-port `development` APK build.

## 2026-12-10

### Build setback & repo hygiene
- **Setback**: The pre-port EAS build failed with `getaddrinfo ENOTFOUND api.expo.dev` after the laptop slept / lost network connectivity.
- Renamed branch `master` → `main`, configured repo git email, added `origin` (`https://github.com/Emmanuel-webDev/Tilt-Lock.git`), and added `scripts/check-secrets.sh` + CI secret-scan job.
- Removed the throwaway nested `.git` in `tiltlock-template/` so template re-scaffolding happens cleanly inside this single repository on branch `feat/template-scaffold`.

### Pre-port template verification (S2)
- Retried EAS `development` APK build on `feat/template-scaffold`: succeeded (`0d509757-aa46-49a5-85d6-e65205f8e761`).
- Installed on physical Android device and tested MWA connect + sign message against Fake Wallet / mobile wallet: confirmed `"sign message: Signed a message with 4u8b......NCmN"`.
- Ready to port TiltLock onto the verified `expo-web3js-minimal` template base.

### Porting & Hackathon Compliance (S2–S7)
- Ported official `expo-web3js-minimal` template base (`polyfill.js`, `metro.config.js`, Expo SDK 58, React 19.3, RN 0.88.2, assets) into `app/` and aligned packages with `npx expo install --fix` (`expo-doctor`: 20/20, `tsc --noEmit`: 0 errors, `modules/tilt-guard` autolinked cleanly). Tagged `v0.1.0-scaffold`.
- Fixed Android 14+ foreground service type guard in `GuardService.kt` (`Build.VERSION_CODES.UPSIDE_DOWN_CAKE`).
- Implemented S3 connect-and-sign flow (`app/src/core/connectFlow.ts`, `app/src/screens/Connect.tsx`, `app/tests/connectFlow.test.ts`) with non-blocking Retry / Continue without verification fallback. Tagged `v0.2.0-wallet-flow`.
- Implemented S4 empty-wallet Dashboard state ("No trades found for this wallet yet" + "Load sample data") with independent `sampleData` store flag (`app/src/core/sampleState.ts`, `app/tests/sampleState.test.ts`), clear sample banners across Dashboard, Trades, Overlay, and Park. Tagged `v0.3.0-empty-state`.
- Implemented S5 official CoinGecko attribution (`app/assets/images/coingecko-logo-white.png`, `"Data powered by"` + hyperlink in `CoinGeckoBadge`, rendered on Dashboard, Trades, Park, and Overlay).
- Added S6 `app/eas.json` (`development`, `preview` APK, `production` profiles).
- Updated S7 `README.md` with exact required section titles and created `docs/SUBMISSION.md`.

### Live CoinGecko Smoke Test & Vercel Production Deploy
- Ran `server/scripts/smoke.mjs` against live wallet `4BdmwiVZKSKUn5R5ctjqi59CHnyeepDTrT5Pv9G1YDVg`:
  - `/balances?networks=solana` (200): confirmed `address`, `decimals`, `balance_raw`, `balance`, `value_usd`, `h24_price_change_percentage`, `total_reserve_in_usd` all match `normalizeHolding`. Added regression test `server/tests/coingecko.test.ts` (13/13 server tests passing).
  - `/pnl?networks=solana` (200): confirmed `token_stats` has `address`, `symbol`, `average_buy_price_usd`.
  - `/trades` (200): wallet had 0 trades in the last 30 days; verified all `RawTrade` attributes against CoinGecko's live OpenAPI spec (`docs.coingecko.com/reference/wallet-trades.md`).
- Verified `hasSeekerGenesisToken` against installed `@solana-mobile/skr-genesis-token/dist/index.d.ts` and Jupiter `https://lite-api.jup.ag/swap/v1/quote` (200).
- **Setback**: First Vercel production deploy returned `500 FUNCTION_INVOCATION_FAILED` (`ERR_MODULE_NOT_FOUND: Cannot find module '/var/task/src/http.ts'`).
- **Fix**: Switched server relative imports from `.ts` to `.js` with `moduleResolution: "NodeNext"` and compiled tests via `tsc && node --test dist/tests/*.test.js` (`9eee048`).
- Redeployed `tiltlock-server` to `https://tiltlock-server.vercel.app`: verified HTTP 200 on `/api/health`, `/api/tilt/status`, `/api/wallet/holdings`, and `/api/seeker/challenge`.
- Set `EXPO_PUBLIC_API_BASE_URL=https://tiltlock-server.vercel.app` in `app/eas.json` (`preview`, `development`, `production`) and gitignored `app/.env`.

### First TiltLock Preview APK Build Setback & Fix
- **Setback**: First EAS `preview` build (`267db1c4-f367-41c4-a92a-81fe982cca49`) failed in the **Bundle JavaScript** phase.
- **Diagnosis**: Reproduced locally with `npx expo export --platform android`: leftover `app/babel.config.js` from Expo 54 referenced top-level `babel-preset-expo`, which is nested inside `expo` in Expo SDK 58 (the official template ships with no `babel.config.js`).
- **Fix**: Removed `app/babel.config.js` and verified `npx expo export --platform android` produces the full 1,278-module Hermes `.hbc` bundle (including `coingecko-logo-white.png`) cleanly.
- Second EAS `preview` build (`920b8560-1c15-4ed0-8c11-4534cb9f8f45`) compiled and finished cleanly (including `modules/tilt-guard`), **but failed to open on-device**.
- **Next**: Hardened startup hydration (`onRehydrateStorage` always sets `hydrated: true`) and guarded `globalThis.Buffer` assignment; switching to an EAS `development` client APK so Metro surfaces exact runtime errors and allows instant JS reload until all flows pass.

## 2026-12-11

### Root cause of APK crash-on-launch found via dev client
- Installed EAS `development` client APK (`cc54abd0-c8a2-4b9d-b419-33d5901d5fd1`) and connected to Metro; surfaced exact native stack trace:
  `UnsupportedOperationException: This function has a reified type parameter and thus can only be inlined at compilation time, not called directly` at `TiltGuardModule.definition(TiltGuardModule.kt)`.
- **Root cause**: `app/modules/tilt-guard/android/build.gradle` used the legacy `apply from: ExpoModulesCorePlugin.gradle` DSL instead of Expo SDK 58's `plugins { id 'expo-module-gradle-plugin' }`, so Kotlin compiled `ModuleDefinition` without the Expo Kotlin compiler plugin.
- **Fix**: Migrated `app/modules/tilt-guard/android/build.gradle` to `id 'expo-module-gradle-plugin'` with `expoModule { canBePublished false }`.
- Hardened `TiltGuardModule.kt` (`startGuard`, `openSettings` OEM fallback, `goHome`) and `GuardService.kt` (null-safe `openAppIntent`, `launchOverlay` guard) before rebuilding the dev client APK.
- Redesigned TiltLock UI + custom app icon / adaptive icon / splash screen using `App Newcomer` mobile structure refined with `Nutlope/hallmark` anti-AI-slop rules (warm paper tokens, zero tracked-caps eyebrows, zero middle-dot meta strings, zero hardcoded hex colours outside `tokens.ts`, purposeful `LivePulse` and `ScanningCard` states while scanning/guarding/signing, official CoinGecko color logo on light surfaces + white logo on dark Overlay).

## 2026-12-12

### Compact `arm64-v8a` APK, navigation polish, and native system overlay fix
- Added `app/plugins/withCompactAndroidBuild.js` (`reactNativeArchitectures=arm64-v8a` + R8/resource shrinking), cutting the dev-client APK from **252 MB → 86.5 MB** (`9dda8d8e-9699-494f-8c44-77a559676933`). Installed and launched cleanly on physical Android hardware.
- Fixed conditional navigation warning after `Connect`, added `BackHeader` across all secondary screens, and added persistent `BottomNav` (**Home · Trades · Park · Settings**) + quick-control tiles on `Dashboard`.
- **Go/no-go device test finding**: `GuardService` was running with Usage Access + Display Over Other Apps + `forceTripped=true` + `app.phantom` watched, yet opening Phantom did not launch the overlay because Android 14/15 & OEM background activity launch (BAL) restrictions block `startActivity()` from a background service.
- **Fix (`GuardService.kt`)**: Upgraded `GuardService` to draw a real native `WindowManager` `TYPE_APPLICATION_OVERLAY` full-screen view directly on top of the guarded app (using `SYSTEM_ALERT_WINDOW`), expanded `UsageStatsManager` lookback to 60s with `queryUsageStats` fallback, and raised `CH_GUARD` to `IMPORTANCE_LOW` so the guard notification is visible. Tapping "Park funds or override in TiltLock" on the native overlay launches `tiltlock://overlay` from a direct user tap.

## 2026-12-13

### Live device verification & P0 calm night overlay pass
- Verified standalone **37.5 MB** `preview` APK (`7edfc9db-a4d2-4ccd-a183-f33321608bf9`) on physical Android device: confirmed both **native `TYPE_APPLICATION_OVERLAY` over Phantom** AND **MWA Connect & Sign** against live `https://tiltlock-server.vercel.app` (after redeploying `server/` from `server/` root to fix Vercel GitHub auto-deploying repo root).
- **P0 (`feat/p0-calm-overlay`)**:
  - Built `app/src/core/copy.ts` and `app/tests/copy.test.ts` (19/19 app tests passing, `tsc --noEmit` 0 errors) for local-time phase copy, deterministic daily variation, no immediate repeat, Dashboard greeting, and lockout countdown (`"Back at 8:00 · 6h 12m"`).
  - Installed `expo-haptics` with safe fallback helper (`app/src/core/haptics.ts`) for lockout and park success.
  - Restyled `app/src/screens/Overlay.tsx` with calm `#0D1424` base, low-opacity phase vertical gradient, 4s-in / 4s-out `Animated` breathing circle respecting `AccessibilityInfo.isReduceMotionEnabled()`, lockout countdown, thumb-zone `"Take me home"` primary action, `"Park my funds"` / `"Lock me out until morning"` secondaries, and quiet `"Continue anyway"` (30s wait + phrase).
  - Wired `getGreeting(now)` and `AppState` resume refresh into `app/src/screens/Dashboard.tsx`.
  - Verified `npm test` (19/19), `npm run typecheck` (0 errors), `scripts/check-secrets.sh` (passed), and `npx expo-doctor` (19/20; only pre-existing patch bumps on `expo` and `expo-dev-client`).
- **P1 (`feat/p1-theme-fonts-nav`)**:
  - Updated `app/src/theme/tokens.ts` to the calm night palette (`#0D1424` bg, `#151F36` surface, `#1E2B47` raised, `#2A3A5C` line, `#E8E6F5` moon, `#8E9BFF` glow) with semantic-only `ok`/`warn`/`trip` colours, updated `app/app.config.ts` and `app/App.tsx` (`StatusBar style="light"`), and unified `CoinGeckoBadge` on dark surfaces.
  - Installed `@expo-google-fonts/fraunces`, `@expo-google-fonts/manrope`, and `@react-navigation/bottom-tabs`; held splash screen in `app/App.tsx` until fonts load with a 2.5s system-font fallback; kept system font with `tabular-nums` for big numbers.
  - Built combined `app/src/screens/Guard.tsx` (Limits + Guarded Apps) and wired `@react-navigation/bottom-tabs` (**Home · Trades · Guard · Settings**) with **Overlay** and **Park** as full-screen modals and deep links (`tiltlock://home`, `/trades`, `/park`, `/overlay`).
  - Updated `Dashboard.tsx` (greeting, calm status line, next-unlock banner), anchored primary buttons in bottom footers for one-handed use, and made `LivePulse` and `ScanningCard` honour Reduce Motion.
  - Verified `npm test` (19/19), `npm run typecheck` (0 errors), `scripts/check-secrets.sh` (passed), and `npx expo-doctor` (19/20).
- **P2 (`feat/p2-brand-logo`)**:
  - Created `app/assets/brand/logo.svg` (balanced crescent moon `#E8E6F5` on `#0D1424` with `#F6B93B` warning-tick dot) and `scripts/build-icons.mjs` (`@resvg/resvg-js`) to render `icon.png`, `android-icon-foreground.png` (inside 66% safe zone), `splash-icon.png`, and `favicon.png` (verified crisp at 48px).
  - Wired all icons in `app/app.config.ts`, updated `BrandMark` in `app/src/components/ui.tsx`, and added the logo + `"TiltLock"` + `"Set it sober. Keep it honest."` tagline to `app/src/screens/Connect.tsx`.
  - Verified `npm test` (19/19), `npm run typecheck` (0 errors), `scripts/check-secrets.sh` (passed), and `npx expo-doctor` (19/20).
- **P3 (`feat/p3-guard-shortcuts`)**:
  - Updated `GuardService.kt` so the `"Close to your limit"` notification opens `tiltlock://home` and includes a single `"Park funds"` action opening `tiltlock://park` (zero pause/snooze/disable actions).
  - Confirmed `Overlay.tsx` `"Take me home"` and hardware Back both call `TiltGuard.goHome()`, and added `KeyEvent.KEYCODE_BACK` handling + `#0D1424` night canvas + `"Take me home"` button to the native `TYPE_APPLICATION_OVERLAY` view in `GuardService.kt`.
  - Verified app tests (19/19), server tests (13/13), typecheck (0 errors), `scripts/check-secrets.sh` (passed), and `npx expo-doctor` (19/20). All P0–P3 native changes batched and ready for a single EAS preview APK build on approval.
- **Non-trade wallet activity documentation (`docs/non-trade-handling`)**:
  - Verified statements (a)–(h) against `server/src/metrics.ts`, `server/src/tilt.ts`, `server/src/coingecko.ts`, `app/src/screens/Park.tsx`, `GuardService.kt`, and CoinGecko's wallet-trades docs (marking failed tx exclusion and staking/LP/lending/NFT/perps labeling honestly as unverified, and documenting the post-lockout rolling 24h nuance for Park sales).
  - Pinned current behavior with 4 new unit tests in `server/tests/metrics.test.ts` (17/17 server tests passing).
  - Documented `"How TiltLock counts activity"` in `README.md`, cost basis rule in `docs/ARCHITECTURE.md`, and added `"How TiltLock counts"` card to `app/src/screens/Settings.tsx`.
- **STEP 5 (`fix/exclude-quote-swaps-hourly`)**:
  - Excluded quote-to-quote swaps (`WSOL`, `USDC`, `USDT` in both legs) from `tradesLast60m` only in `server/src/metrics.ts`.
  - Updated/added 4 unit tests in `server/tests/metrics.test.ts` (20/20 server tests passing) and updated `README.md` (`"Swaps per hour"` + limitation that SOL day-trading via USDC is not flagged for overtrading).
  - Redeployed `server/` to `https://tiltlock-server.vercel.app`.
- **Native overlay parity fix (`fix/native-overlay-redesign`)**:
  - Device test on `versionCode 4` (`84fcfe87-3044-4c33-a56a-6d0259db0959`) caught that `GuardService.kt`'s native `TYPE_APPLICATION_OVERLAY` drawn over guarded apps still rendered the pre-redesign dark red bar and static copy (only the React Native `Overlay.tsx` screen had the P0b redesign).
  - Added `OverlayCopy.kt` (mirroring `app/src/core/copy.ts` 5 local day phases, 6 lines per phase + lockout lines, deterministic daily seed, no-repeat via `GuardPrefs.kt`, and lockout countdown) and redesigned `GuardService.kt`'s native overlay with the phase gradient, 4s-in/4s-out breathing circle (honouring Reduce Motion), thumb-zone `"Take me home"`, `"Park my funds"` (`tiltlock://park`), `"Lock me out until morning"` (haptic), and `"Continue anyway"` (`tiltlock://overlay`).
- **MWA single-session fix & Final Submission Pass (`chore/final-submission-pass`)**:
  - Device testing on `versionCode 5` hit `-1 / authorization request failed` on the second back-to-back `transact()` call in `verifySeeker`. Fixed by combining `authorize` + `/api/seeker/challenge` + `signMessages` into a single `transact()` session (`connectAndVerifySingleSession`) and adding `authorizeWithFallback` in `app/src/wallet/mwa.ts`.
  - Removed 7 unused Expo template / old color logo assets from `app/assets/images/`, rewrote `README.md` strictly from verified code with exact required hackathon section titles, and updated `docs/SUBMISSION.md`.
  - Verified app tests (19/19), server tests (20/20), typecheck (0 errors), and `scripts/check-secrets.sh` (passed). Triggering final `production` release APK build.

## 2026-12-14

### Production release APK, live Park verification, and submission links
- Built `production` release APK (`versionCode 6`, commit `075f3d8`, `bb12d910-6f49-4921-a93a-b31788015a43`, 37.7 MB).
- Verified live Park swap pipeline end-to-end against `https://tiltlock-server.vercel.app` (no broadcast): `/api/wallet/holdings` (200), `/api/swap/quote` BONK→USDC (200), `/api/swap/build` (200, 1,164-char base64 tx), `VersionedTransaction.deserialize` (v0, 4 compiled instructions).
- Published GitHub Release `v1.0.0-submission` with the 37.7 MB Android release APK attached.
- Recorded demo video (`https://youtube.com/shorts/luRwP55rJ4M?feature=share`) and updated `README.md`, `docs/SUBMISSION.md`, and `CHANGELOG.md`.
