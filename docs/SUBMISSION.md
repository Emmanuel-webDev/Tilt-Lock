# TiltLock — Hackathon Submission Pack

Target: **Long Tail Hackathon (CoinGecko API x Superteam)** — Seeker Mobile Track.

## Deadlines
- **CoinGecko API key access form:** Dec 12, 23:59 UTC
- **Target release APK (`v0.4.0-first-apk` → `v1.0.0-submission`):** Dec 14
- **Final submission:** Dec 15, 23:59 UTC

## Final Submission Checklist
- [x] CoinGecko Pro API smoke test (`server/scripts/smoke.mjs`) passes against a live Solana wallet; response shape pinned with unit test (`server/tests/coingecko.test.ts`).
- [x] Server deployed to Vercel (`https://tiltlock-server.vercel.app`; `GET /api/health`, `GET /api/tilt/status`, and `GET /api/seeker/challenge` verified HTTP 200).
- [x] `app/.env` and `app/eas.json` configured with deployed `EXPO_PUBLIC_API_BASE_URL`.
- [x] Standalone `arm64-v8a` APK built via `eas build --platform android --profile preview` (`versionCode 5`, commit `5a1bbff`).
- [ ] Clean-phone walkthrough on `versionCode 5` with Fake Wallet:
  - [ ] Connect & sign works first try.
  - [ ] Permissions granted (Usage access + Display over other apps).
  - [ ] Guarded apps selected + limits configured in **Guard** tab.
  - [ ] Dashboard empty state → **Load sample data** → **Simulate tilt**.
  - [ ] Opening guarded app triggers redesigned calm night overlay within ~3 seconds (phase gradient, breathing circle, time-of-day copy).
  - [ ] Overlay actions tested: **Take me home**, **Lock me out until morning** (goes home + haptic), **Continue anyway** (30s wait + typed phrase), Back button (goes home), **Park my funds**.
- [ ] 2–4 real screenshots / GIFs added to `README.md`.
- [ ] APK attached to GitHub Releases (`v0.4.0-first-apk`, `v1.0.0-submission`) and linked in `README.md`.
- [ ] Demo video recorded (<= 3 minutes) and linked in `README.md`.
- [x] `bash scripts/check-secrets.sh`, `server` tests (20/20) & typecheck, and `app` tests (19/19) & typecheck all pass.
- [ ] Tag `v1.0.0-submission` pushed to public repo.

## 3-Minute Demo Script (with Fake Wallet)

1. **(0:00 – 0:20) Hook:**
   "Every crypto trader has revenge-traded at 2 AM after a bad loss. Willpower fails when you're tilted — limits set while calm don't. TiltLock is a native Android circuit-breaker for Solana Seeker."
2. **(0:20 – 0:55) Connect & Sign (Fake Wallet):**
   Open TiltLock → tap **Connect & sign** → approve in **Fake Wallet** → approve the challenge signature → show onboarding into **Permissions** (Usage Access + Display over other apps), pick a guarded app, and set a $50 loss limit.
3. **(0:55 – 1:35) Dashboard, Empty-Wallet State & CoinGecko Attribution:**
   Show the Dashboard empty-wallet state (*"No trades found for this wallet yet"*), point out the **"Data powered by CoinGecko"** attribution badge, tap **Load sample data** (wallet stays connected, sample data clearly labelled), and show the TiltDial, 24h loss, losing streak, swaps/hour, and **Trades** screen.
4. **(1:35 – 2:15) Simulate Tilt & Native Android Overlay:**
   Tap **Simulate tilt**, switch to the guarded app from the background — within ~3 seconds TiltLock's native Kotlin `GuardService` opens the full-screen overlay on top of it showing realized 24h loss and the limits set while calm. Show the 30-second + typed-phrase friction under **Continue anyway**.
5. **(2:15 – 2:45) Park My Funds:**
   Tap **Park my funds**, pick **USDC**, **SOL**, or **SKR**, explain how CoinGecko pool liquidity filters out thin tokens and Jupiter builds the unsigned swap transaction signed in the user's wallet.
6. **(2:45 – 3:00) Seeker Perks & Close:**
   Show Seeker Genesis Token perks (unlimited guarded apps), mention privacy (limits & app usage stay on-device; CoinGecko API key never leaves the server), and close.

## Draft X Post (DO NOT POST AUTOMATICALLY)

> Revenge trading at 2 AM is how good portfolios blow up.
>
> We built **TiltLock** for Solana Seeker — a native Android circuit-breaker powered by @coingecko_api onchain wallet data and @solanamobile Mobile Wallet Adapter.
>
> - Set loss, losing-streak & swaps/hr limits while calm (24h delay to loosen)
> - Native Android foreground guard pops a full-screen speed bump over your trading apps when you cross your limits
> - One-tap Park into USDC, SOL, or SKR via Jupiter, filtered by CoinGecko pool liquidity
> - Seeker Genesis Token holders unlock unlimited guarded apps
>
> Built for the Long Tail Hackathon with @superteam.
> Repo + APK: https://github.com/Emmanuel-webDev/Tilt-Lock
> Demo: [DEMO_LINK]
