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
