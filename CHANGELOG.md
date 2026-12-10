# Changelog

All notable milestones and changes to TiltLock will be documented here.

## [Unreleased]

### Still Open
- Official CoinGecko attribution badge across Dashboard, Trades, Park, and Overlay.
- `app/eas.json` preview/production APK profiles, updated `README.md`, and `docs/SUBMISSION.md`.
- Live CoinGecko smoke test (`server/scripts/smoke.mjs`) and Vercel production deploy.
- First preview APK release (`v0.4.0-first-apk`) and final submission (`v1.0.0-submission`).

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
