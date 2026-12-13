# TiltLock

A native Android circuit-breaker for revenge trading on Solana Seeker. Set your trading limits while calm; when your real onchain losses cross them, TiltLock displays a full-screen warning over your guarded trading app and lets you park long-tail tokens into USDC, SOL, or SKR in one flow.

Built for the **Long Tail Hackathon** (CoinGecko API x Superteam) — **Seeker Mobile** track.

## Download APK

- **Android APK (GitHub Release):** `TODO — attach preview/release APK at https://github.com/Emmanuel-webDev/Tilt-Lock/releases`

## Demo Video

- **3-minute walkthrough:** `TODO — add demo video link (max 3 minutes)`

## Screenshots

- `TODO 1: Connect & Sign (Mobile Wallet Adapter + Fake Wallet)`
- `TODO 2: Dashboard (TiltDial, 24h loss, losing streak, swaps/hr, CoinGecko attribution)`
- `TODO 3: Full-screen Tilt Overlay over guarded trading app`
- `TODO 4: Park Funds flow (USDC / SOL / SKR via Jupiter)`

## Built from the official Solana Mobile template, and what we added

TiltLock starts from the official Solana Mobile Expo template (`solana-mobile/templates`, `mobile/expo-web3js-minimal`), preserving its Expo SDK 58 configuration, `react-native-quick-crypto` / `react-native-quick-base64` / `react-native-get-random-values` polyfills (`app/polyfill.js`), per-project Metro cache (`app/metro.config.js`), and Android MWA foundation. We verified MWA connect + sign on a physical Android device on the unmodified template before porting.

Built on top of the template:
- **Native Android Guard Module (`app/modules/tilt-guard/`):** Kotlin foreground service (`GuardService.kt`) polling `UsageStatsManager` every 1.5s, fetching tilt status natively every 60s, launching `tiltlock://overlay` via `SYSTEM_ALERT_WINDOW`, and restarting on device boot (`BootReceiver.kt`).
- **Pure Client Core Logic (`app/src/core/`):** Tilt pressure evaluator (`tilt.ts`, mirrored in `TiltEvaluator.kt`), 24-hour cooling-off delay for loosening limits (`limits.ts`), connect-and-sign orchestration with non-blocking fallback (`connectFlow.ts`), and empty-wallet / independent sample-data state (`sampleState.ts`).
- **End-to-End Mobile UI (`app/src/screens/`):** Connect & sign, Permissions, Watched Apps picker, Limits, Dashboard (with empty-wallet state + "Load sample data" + "Simulate tilt"), Trades, Full-screen Overlay (Park / Lockout / 30s + typed-phrase Override), Park, and Settings.
- **Stateless Vercel API Proxy (`server/`):** Keeps `COINGECKO_API_KEY` off the APK, computes realized PnL / losing streak / swaps-per-hour (`server/src/metrics.ts`), proxies allow-listed Jupiter quotes & swaps, and verifies Seeker Genesis Token ownership.

## How Coingecko API is used

All CoinGecko Pro API requests run in `server/` (`server/src/coingecko.ts`), so the API key never ships in the APK or repository.

| CoinGecko Endpoint | Purpose | Called From |
|---|---|---|
| `GET /onchain/networks/solana/wallets/{address}/trades` | Fetches 7-day swap history for realized 24h loss, losing streak, and swaps/hour | `server/src/coingecko.ts` (`fetchWalletTrades`) → `server/src/tilt.ts` → `server/api/tilt/status.ts`, `server/api/tilt/trades.ts` |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | Fetches all-time average buy prices to seed cost basis for tokens bought before the 7-day window | `server/src/coingecko.ts` (`fetchWalletPnlTokens`) → `server/src/tilt.ts` → `server/api/tilt/status.ts`, `server/api/tilt/trades.ts` |
| `GET /onchain/wallets/{address}/balances?networks=solana` | Fetches wallet token balances and pool liquidity (`total_reserve_in_usd`) to filter exitable holdings for Park | `server/src/coingecko.ts` (`fetchHoldings`) → `server/api/wallet/holdings.ts` |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Fetches onchain token metadata | `server/src/coingecko.ts` (`fetchTokenInfo`) → `server/api/token/info.ts` |

- **Loss calculation (`server/src/metrics.ts`):** SOL and stablecoins are treated as cash; sells without a known cost basis are flagged as unpriced and never falsely trip the guard.
- **Attribution (`app/src/components/ui.tsx`):** `CoinGeckoBadge` renders `"Data powered by"` next to the official white CoinGecko logotype (`app/assets/images/coingecko-logo-white.png`) linked to `https://www.coingecko.com`, displayed on every market-data screen (`Dashboard.tsx`, `Trades.tsx`, `Park.tsx`, `Overlay.tsx`).

## How Solana Mobile is used

- **Mobile Wallet Adapter `authorize` & `signMessages` (`app/src/wallet/mwa.ts`, `app/src/core/connectFlow.ts`, `app/src/screens/Connect.tsx`):** Authorizes the user's wallet (Seed Vault, Phantom, or Fake Wallet) and immediately requests an ed25519 signature over a server-issued challenge. If the server is unreachable, the user can retry or continue without Seeker verification.
- **Mobile Wallet Adapter `signAndSendTransactions` (`app/src/wallet/mwa.ts`, `app/src/screens/Park.tsx`):** Deserializes unsigned Jupiter `VersionedTransaction` payloads and hands them to the wallet for user approval during Park.
- **Jupiter Swap Routing (`server/src/jupiter.ts`, `server/api/swap/quote.ts`, `server/api/swap/build.ts`):** Proxies quotes and unsigned swap transactions via `https://lite-api.jup.ag/swap/v1`, strictly allow-listing output mints to USDC, WSOL, and SKR.
- **Seeker Genesis Token Verification (`server/src/seeker.ts`, `server/api/seeker/challenge.ts`, `server/api/seeker/verify.ts`):** Issues HMAC-signed challenges, verifies ed25519 signatures with `tweetnacl`, and checks SGT ownership onchain via `@solana-mobile/skr-genesis-token` + `@solana/kit`. SGT holders unlock unlimited guarded apps (free tier: 2).
- **SKR Park Target (`server/src/jupiter.ts`, `app/src/config.ts`):** Supports `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3` alongside USDC and SOL as a one-tap park target.

## Repository layout

```text
app/        Expo (React Native + TypeScript) Android app + Kotlin TiltGuard native module
server/     Stateless Vercel API proxy (CoinGecko, Jupiter, Seeker SGT verification)
scripts/    Repository safety scripts (check-secrets.sh)
docs/       Architecture notes, dated progress log, and submission checklist
```

## Setup

Copy the committed `.env.example` templates (which contain blank values only; real `.env` files are gitignored).

### 1. Server

```bash
cd server
cp .env.example .env   # Fill in COINGECKO_API_KEY, CHALLENGE_SECRET, SOLANA_RPC_URL
npm install
npm test
npm run typecheck
COINGECKO_API_KEY=... npm run smoke -- <solana-wallet-address>
npx vercel deploy --prod
```

### 2. App (EAS Cloud Build)

TiltGuard is a custom Kotlin native module and MWA requires a native Android build (Expo Go is not supported).

```bash
cd app
cp .env.example .env   # Set EXPO_PUBLIC_API_BASE_URL=https://<your-vercel-app>
npm install
npm test
npm run typecheck
npx expo-doctor
npx expo prebuild --platform android --no-install
```

Build installable APKs with EAS (`app/eas.json`):

```bash
cd app
eas build --platform android --profile development   # Dev client APK (live JS reload over Metro)
eas build --platform android --profile preview       # Standalone preview APK
eas build --platform android --profile production    # Production release APK
```

### 3. Secret scan

Run before every commit (also enforced in `.github/workflows/ci.yml`):

```bash
bash scripts/check-secrets.sh
```

## Known limitations & unverified items

- [ ] **Live CoinGecko smoke test:** `server/scripts/smoke.mjs` has not yet been run against a live Pro API key to confirm exact `/balances` field names.
- [ ] **Vercel production deploy:** Server endpoints have passed unit tests and typecheck locally, but live Vercel deployment is pending `COINGECKO_API_KEY` and `SOLANA_RPC_URL`.
- [ ] **Preview APK device walkthrough:** Unmodified template MWA connect + sign is verified on physical Android hardware; full TiltLock preview APK (Kotlin `GuardService` + `SYSTEM_ALERT_WINDOW` overlay over a guarded app, reboot persistence, and real mainnet micro-swap) still needs to be built and tested on-device.
- [ ] **SKR decimals & app assets:** Confirm SKR token decimals in `app/src/config.ts` on mainnet and replace template placeholder icon/splash with final TiltLock artwork.
- [ ] **Solana dApp Store policy:** Review `PACKAGE_USAGE_STATS` and `SYSTEM_ALERT_WINDOW` permission disclosures before dApp Store listing.

### How TiltLock counts activity

- **Counted:** priced DEX swaps returned by CoinGecko's wallet trades endpoint (`server/src/coingecko.ts`, `server/src/metrics.ts`).
- **Not counted:** plain transfers (the wallet transfers endpoint is never called), airdrops and received tokens until they are sold, and Solana network or priority fees.
- **Not verified:** failed/reverted transactions are not verified to be excluded by CoinGecko's `/trades` documentation; whether CoinGecko ever labels staking, LP, lending, NFT, or perps interactions as swaps is also not verified.
- **Estimated:** when a sold token has no buy inside the 7-day lookback window, TiltLock falls back to `average_buy_price_usd` from `/onchain/wallets/{address}/pnl` and marks the result `estimated`.
- **Left out:** sales with no cost basis or no USD price are tracked in `unpricedSells24h` and excluded from `loss24hUsd` and `losingStreak`.
- **Swaps per hour:** `tradesLast60m` counts unique transactions in the last 60 minutes that involve at least one non-quote token. Quote-to-quote swaps (`WSOL`, `USDC`, `USDT` in both legs) are excluded from `tradesLast60m` (and produce no PnL). **Limitation:** SOL day-trading via USDC is not flagged for overtrading.
- **Park sales:** swapping a losing token via Park is a normal DEX sale and counts in `loss24hUsd`. The overnight lockout is stored separately on the device (`lockoutUntil`) and skips metric re-fetching while active; once the lockout ends, that realized loss remains in the rolling 24-hour window until 24 hours have passed.
