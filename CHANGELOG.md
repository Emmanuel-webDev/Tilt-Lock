# Changelog

All notable milestones and changes to TiltLock will be documented here.

## [Unreleased]

### Added
- Secret scanning script (`scripts/check-secrets.sh`) blocking tracked `.env` files, keystores/APKs, CoinGecko key patterns, and local `COINGECKO_API_KEY` values.
- CI `secret-scan` job in `.github/workflows/ci.yml`.
- Dated engineering progress log in `docs/PROGRESS.md`.

### Fixed
- `.gitignore` now ignores `/app/android/` and `/app/ios/` so `app/modules/tilt-guard/android/` is tracked in git.
- Updated `@solana/kit` in `server/package.json` to `^5.0.0` to satisfy `@solana-mobile/skr-genesis-token@1.0.1` peer dependency.

### Still Open
- Re-scaffold `app/` on `feat/template-scaffold` from official `expo-web3js-minimal` template and verify pre-port EAS development APK with Fake Wallet.
- Wire connect-and-sign flow, empty-wallet state + sample data flag, and official CoinGecko attribution badge.
- Live CoinGecko smoke test (`server/scripts/smoke.mjs`) and Vercel production deploy.
- First preview APK release (`v0.4.0-first-apk`) and final submission (`v1.0.0-submission`).
