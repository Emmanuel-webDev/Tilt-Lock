# Changelog

All notable milestones and changes to TiltLock will be documented here.

## [Unreleased]

### Still Open
- Connect-and-sign flow with graceful fallback (`v0.2.0-wallet-flow`).
- Empty-wallet Dashboard state and separate sample-data flag (`v0.3.0-empty-state`).
- Official CoinGecko attribution badge across Dashboard, Trades, Park, and Overlay.
- `app/eas.json` preview/production APK profiles, updated `README.md`, and `docs/SUBMISSION.md`.
- Live CoinGecko smoke test (`server/scripts/smoke.mjs`) and Vercel production deploy.
- First preview APK release (`v0.4.0-first-apk`) and final submission (`v1.0.0-submission`).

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
