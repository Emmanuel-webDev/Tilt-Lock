# TiltLock

A circuit-breaker for revenge trading on Solana Seeker. You set limits while calm. When your real onchain losses cross them, TiltLock opens a full-screen warning over your trading app and offers one tap to park your funds in USDC, SOL or SKR.

Built for the Long Tail hackathon (CoinGecko API x Superteam), Seeker Mobile track.

## Repository layout

```
app/       Expo (React Native, TypeScript) Android app + native TiltGuard module (Kotlin)
server/    Stateless Vercel API proxy: CoinGecko, Jupiter, Seeker verification
docs/      Architecture notes and the release checklist
```

## How CoinGecko API is used

All calls are made by `server/`, so the API key never reaches the APK or the repo.

| Endpoint | Used for |
|---|---|
| `GET /onchain/networks/solana/wallets/{address}/trades` | Every swap in the last 7 days. Drives realized loss, losing streak and swaps per hour. |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | Average buy price per token. Seeds the cost basis for tokens bought before the 7-day window. PnL is all-time only, so it cannot give a 24-hour figure on its own. |
| `GET /onchain/wallets/{address}/balances?networks=solana` | What can be parked, with `total_reserve_in_usd` pool liquidity per holding. |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Token details. |

Loss maths lives in `server/src/metrics.ts` (pure, unit-tested). SOL and stablecoins are treated as cash, so swapping them is not a trading result. A sale with no known cost basis is reported as "unpriced" and never trips the guard.

The app shows a "Powered by CoinGecko API" badge on every screen that renders market data. Replace the text mark in `app/src/components/ui.tsx` (`CoinGeckoBadge`) with the official logo asset from CoinGecko's brand guidelines before you submit.

## How Solana is used

- **Mobile Wallet Adapter**: authorize, `signMessages` (Seeker verification) and `signAndSendTransactions` (the park swap). On a Seeker this goes through Seed Vault.
- **Jupiter**: quotes and unsigned swap transactions, proxied by the server. Output tokens are allow-listed (USDC, SOL, SKR).
- **Seeker Genesis Token**: the server issues a short-lived challenge, the wallet signs it, the server verifies the signature and then checks the SGT onchain with `@solana-mobile/skr-genesis-token`. SGT holders guard unlimited apps (free plan: 2).
- **SKR** (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) is a supported park target.

## Run it

### 1. Server

```bash
cd server
cp .env.example .env        # fill in COINGECKO_API_KEY, CHALLENGE_SECRET, SOLANA_RPC_URL
npm install
npm test
COINGECKO_API_KEY=... npm run smoke -- <a-solana-wallet>   # checks the live response shapes
npx vercel deploy           # set the same variables in the Vercel project
```

### 2. App

```bash
cd app
cp .env.example .env        # EXPO_PUBLIC_API_BASE_URL=https://<your-vercel-app>
npm install
npx expo install --fix      # aligns Expo package versions with the installed SDK
npm test
npx expo prebuild --platform android
npx expo run:android --variant release    # or build with EAS
```

TiltGuard is a native module, so Expo Go cannot run it. Use a development build or the release APK. Without it the app still launches in a reduced mode and says so.

## How the guard works

1. `GuardService` (foreground service) checks the front app every 1.5 seconds with `UsageStatsManager`.
2. It polls `/api/tilt/status` every 60 seconds itself, so it works when the JS runtime is not running.
3. If a guarded app opens while the state is tripped (or the user is locked out), it opens `tiltlock://overlay` on top of it. This relies on the "display over other apps" permission.
4. The overlay offers Park, Lock out until 08:00, or Continue anyway (30 second wait plus a typed phrase, logged to history).

Limits, guarded apps and usage never leave the device. The server only sees the public wallet address. Raising a limit takes 24 hours to apply (`app/src/core/limits.ts`).

The overlay is a speed bump the user chose. It is not a hard block, and the app says so.

## Demo mode

"Try demo mode" on the first screen loads clearly labelled sample trades and a "Simulate tilt" button, so a judge with an empty wallet or an emulator sees the full flow. Settings has a Seeker perks preview switch for devices without an SGT.

## Before you submit: things I could not test

This code was written without a device, an Android SDK or network access. Unit tests cover the loss maths, tilt evaluation and limits logic. Everything below still needs a real run.

- [ ] Build the APK and install it on a physical phone. `npm install`, `expo install --fix` and the Gradle build have not been run.
- [ ] Overlay appears on top of Phantom or Telegram from the background (Android 10+ needs the overlay permission for this). This is the go or no-go test.
- [ ] `npm run smoke` against a real Solana wallet. In particular confirm the balances field names that `normalizeHolding` expects (`address`, `decimals`, an amount field, `value_usd`, `total_reserve_in_usd`).
- [ ] `server/tests/seeker.test.ts` passes after `npm install`.
- [ ] The call shape of `hasSeekerGenesisToken` in `server/src/seeker.ts` matches the installed package version.
- [ ] Jupiter base URL and API key requirements (`JUPITER_BASE_URL`, `JUPITER_API_KEY`).
- [ ] Swap and sign on mainnet with a small amount using a real wallet or Fake Wallet.
- [ ] Confirm the SKR token's decimals (`app/src/config.ts`) and the package names of your guarded apps (the app reads installed apps from the device).
- [ ] Check dApp Store policy on usage-access and overlay permissions before listing.
- [ ] Add an app icon, splash and screenshots.

## Submission checklist

- Release APK installs on a clean phone and connect plus sign works first try.
- Public repo with this README and `.env.example` files, no secrets committed.
- Demo video under 3 minutes (script in `docs/ARCHITECTURE.md`).
- Post on X tagging @coingecko_api and @superteam.
- Deadline: Dec 15, 23:59 UTC.

## Scaling notes

- Server is stateless. Replace `server/src/cache.ts` and the rate limiter in `server/src/http.ts` with Redis (for example Upstash) to share state across instances.
- Add FCM push so alerts reach users when the device service is killed.
- Add scheduled lockouts (for example 23:00 to 07:00) and tokenized-gold park targets via CoinGecko's RWA endpoints.
- Add dead-token pattern flags using token info and pool liquidity event data.
