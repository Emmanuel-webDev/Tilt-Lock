# TiltLock

A native Android circuit-breaker for revenge trading on Solana Seeker. Set your trading limits while calm; when your realized onchain losses cross them, TiltLock draws a calm full-screen speed bump over your guarded trading app and lets you park long-tail tokens into USDC, SOL, or SKR in one flow.

Built for the **Long Tail Hackathon** (CoinGecko API x Superteam) — **Seeker Mobile** track.

## Download APK

- **GitHub Release (`v1.0.0-submission`, 37.7 MB):** https://github.com/Emmanuel-webDev/Tilt-Lock/releases/tag/v1.0.0-submission
- **Direct APK download:** https://github.com/Emmanuel-webDev/Tilt-Lock/releases/download/v1.0.0-submission/application-bb12d910-6f49-4921-a93a-b31788015a43.apk

## Demo Video

- **Demo walkthrough:** https://youtube.com/shorts/luRwP55rJ4M?feature=share

## Screenshots

- `TODO 1: Connect & Sign (crescent-moon logo, "Set it sober. Keep it honest.", Mobile Wallet Adapter + Fake Wallet)`
- `TODO 2: Dashboard (Fraunces greeting, TiltDial, 24h loss, losing streak, swaps/hr, CoinGecko attribution, 4-tab bar)`
- `TODO 3: Calm Night Overlay over Phantom (phase gradient, breathing circle, time-of-day copy, thumb-zone "Take me home")`
- `TODO 4: Park Funds flow (USDC / SOL / SKR via Jupiter + Guard tab)`

## Built from the official Solana Mobile template, and what we added

TiltLock starts from the official Solana Mobile Expo template (`solana-mobile/templates`, `mobile/expo-web3js-minimal`), preserving its Expo SDK 58 configuration, `react-native-quick-crypto` / `react-native-quick-base64` / `react-native-get-random-values` polyfills (`app/polyfill.js`), per-project Metro config (`app/metro.config.js`), and Android Mobile Wallet Adapter setup. Before porting TiltLock, we built and verified MWA connect + sign on a physical Android device using the unmodified template.

Built on top of the template:
- **Native Android Guard Module (`app/modules/tilt-guard/`):** Kotlin foreground service (`GuardService.kt`) polling `UsageStatsManager` every 1.5s, fetching tilt metrics every 60s, drawing a native `TYPE_APPLICATION_OVERLAY` full-screen speed bump directly over guarded trading apps (with local time-of-day copy in `OverlayCopy.kt`, a breathing circle respecting Reduce Motion, and hardware Back → home screen), posting `"Close to your limit"` warning notifications with `tiltlock://home` tap + `"Park funds"` (`tiltlock://park`) action, and restarting after reboot (`BootReceiver.kt`).
- **Pure Client Core Logic (`app/src/core/`):** Tilt pressure evaluator (`tilt.ts`, mirrored in `TiltEvaluator.kt`), 24-hour cooling-off delay for loosening limits (`limits.ts`), connect-and-sign orchestration with non-blocking fallback (`connectFlow.ts`), time-of-day overlay copy & countdown (`copy.ts`), safe haptics wrapper (`haptics.ts`), and empty-wallet / independent sample-data state (`sampleState.ts`).
- **Calm Night Mobile UI (`app/src/screens/`, `app/src/navigation/`):** Deep navy `#0D1424` theme with Fraunces + Manrope fonts, 4-tab bottom navigation (**Home · Trades · Guard · Settings**), full-screen **Overlay** and **Park** modals, deep links (`tiltlock://home`, `/trades`, `/guard`, `/settings`, `/park`, `/overlay`), and a reproducible crescent-moon SVG → PNG icon pipeline (`app/assets/brand/logo.svg`, `scripts/build-icons.mjs`).
- **Stateless Vercel API Proxy (`server/`):** Deployed at `https://tiltlock-server.vercel.app`. Keeps `COINGECKO_API_KEY` off the APK, computes realized 24h loss / losing streak / swaps-per-hour (`server/src/metrics.ts`), proxies allow-listed Jupiter quotes & swaps (`server/src/jupiter.ts`), and verifies Seeker Genesis Token ownership (`server/src/seeker.ts`).

## How Coingecko API is used

All CoinGecko Pro API requests run in `server/src/coingecko.ts` on Vercel (`https://tiltlock-server.vercel.app`), so the API key never ships in the APK or repository.

| CoinGecko Endpoint | Purpose | Called From |
|---|---|---|
| `GET /onchain/networks/solana/wallets/{address}/trades` | Fetches 7-day swap history for realized 24h loss, losing streak, and swaps/hour | `server/src/coingecko.ts` (`fetchWalletTrades`) → `server/src/tilt.ts` → `server/api/tilt/status.ts`, `server/api/tilt/trades.ts` |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | Fetches all-time average buy prices to seed cost basis for tokens bought before the 7-day window | `server/src/coingecko.ts` (`fetchWalletPnlTokens`) → `server/src/tilt.ts` → `server/api/tilt/status.ts`, `server/api/tilt/trades.ts` |
| `GET /onchain/wallets/{address}/balances?networks=solana` | Fetches wallet token balances and pool liquidity (`total_reserve_in_usd`) to filter exitable holdings for Park | `server/src/coingecko.ts` (`fetchHoldings`) → `server/api/wallet/holdings.ts` |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Fetches onchain token metadata | `server/src/coingecko.ts` (`fetchTokenInfo`) → `server/api/token/info.ts` |

- **Attribution (`app/src/components/ui.tsx`):** `CoinGeckoBadge` renders `"Data powered by"` beside the official white CoinGecko logotype (`app/assets/images/coingecko-logo-white.png`) linked to `https://www.coingecko.com`, displayed on every market-data screen (`Dashboard.tsx`, `Trades.tsx`, `Park.tsx`, `Overlay.tsx`).

## How Solana Mobile is used

- **Mobile Wallet Adapter `authorize` & `signMessages` (`app/src/wallet/mwa.ts`, `app/src/core/connectFlow.ts`, `app/src/screens/Connect.tsx`):** Authorizes the user's wallet (Seed Vault, Phantom, or Fake Wallet) and immediately requests an ed25519 signature over a server-issued challenge (`/api/seeker/challenge` → `/api/seeker/verify`). If the server is unreachable, the user can retry or continue without Seeker verification.
- **Mobile Wallet Adapter `signAndSendTransactions` (`app/src/wallet/mwa.ts`, `app/src/screens/Park.tsx`):** Deserializes unsigned Jupiter `VersionedTransaction` payloads and passes them to the wallet for user approval during Park.
- **Jupiter Swap Routing (`server/src/jupiter.ts`, `server/api/swap/quote.ts`, `server/api/swap/build.ts`):** Proxies quotes and unsigned swap transactions via `https://lite-api.jup.ag/swap/v1`, strictly allow-listing output mints to USDC, WSOL, and SKR.
- **Seeker Genesis Token Verification (`server/src/seeker.ts`, `server/api/seeker/challenge.ts`, `server/api/seeker/verify.ts`):** Issues HMAC-signed challenges, verifies ed25519 signatures with `tweetnacl`, and checks SGT ownership onchain via `@solana-mobile/skr-genesis-token` + `@solana/kit`. SGT holders unlock unlimited guarded apps (free tier: 2).
- **SKR Park Target (`server/src/jupiter.ts`, `app/src/config.ts`):** Supports `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3` alongside USDC and SOL as a one-tap park target.

## Repository layout

```text
app/        Expo SDK 58 (React Native + TypeScript) Android app + Kotlin TiltGuard module
server/     Stateless Vercel API proxy (CoinGecko Pro API, Jupiter, Seeker SGT verification)
scripts/    Icon generator (build-icons.mjs) and secret scan (check-secrets.sh)
docs/       Architecture notes, dated progress log, and hackathon submission pack
```

## Setup

Copy the committed `.env.example` templates (`server/.env.example`, `app/.env.example`), which contain blank values only. Real `.env` files are gitignored and never committed.

### 1. Server

```bash
cd server
cp .env.example .env   # Fill in COINGECKO_API_KEY, CHALLENGE_SECRET, SOLANA_RPC_URL
npm install
npm test               # 20 unit tests
npm run typecheck
npm run smoke -- <solana-wallet-address>
npx vercel deploy --prod
```

### 2. App (EAS Cloud Build)

TiltGuard is a custom Kotlin native module and Mobile Wallet Adapter requires a native Android build (Expo Go is not supported).

```bash
cd app
cp .env.example .env   # Set EXPO_PUBLIC_API_BASE_URL=https://<your-vercel-app>
npm install
npm test               # 19 unit tests
npm run typecheck
npx expo-doctor
```

Build installable `arm64-v8a` APKs with EAS (`app/eas.json`):

```bash
cd app
eas build --platform android --profile development   # Dev client APK (Metro live reload)
eas build --platform android --profile preview       # Standalone preview APK
eas build --platform android --profile production    # Production release APK
```

### 3. Secret scan

Run before every commit (also enforced in `.github/workflows/ci.yml`):

```bash
bash scripts/check-secrets.sh
```

## Known limitations

- **How TiltLock counts activity:**
  - **Counted:** priced DEX swaps returned by CoinGecko's wallet trades endpoint (`server/src/coingecko.ts`, `server/src/metrics.ts`).
  - **Not counted:** plain transfers (the wallet transfers endpoint is never called), airdrops and received tokens until they are sold, and Solana network or priority fees.
  - **Not verified:** failed/reverted transactions are not verified to be excluded by CoinGecko's `/trades` documentation; whether CoinGecko ever labels staking, LP, lending, NFT, or perps interactions as swaps is also not verified.
  - **Estimated:** when a sold token has no buy inside the 7-day lookback window, TiltLock falls back to `average_buy_price_usd` from `/onchain/wallets/{address}/pnl` and marks the result `estimated`.
  - **Left out:** sales with no cost basis or no USD price are tracked in `unpricedSells24h` and excluded from `loss24hUsd` and `losingStreak`.
  - **Swaps per hour:** `tradesLast60m` counts unique transactions in the last 60 minutes that involve at least one non-quote token. Quote-to-quote swaps (`WSOL`, `USDC`, `USDT` in both legs) are excluded from `tradesLast60m` (and produce no PnL). **Limitation:** SOL day-trading via USDC is not flagged for overtrading.
  - **Park sales:** swapping a losing token via Park is a normal DEX sale and counts in `loss24hUsd`. The overnight lockout is stored separately on the device (`lockoutUntil`) and skips metric re-fetching while active; once the lockout ends, that realized loss remains in the rolling 24-hour window until 24 hours have passed.
- **Not a hard OS block:** TiltLock is a voluntary commitment device / speed bump. Users can always choose **Continue anyway** (30-second wait + typed phrase), revoke Android permissions, or uninstall the app.
- **Live mainnet Park swap & SKR decimals:** Jupiter `/quote` and `/swap` and the Park flow in sample mode are tested; a real mainnet micro-swap and SKR token decimals (`app/src/config.ts`) should be verified before a public Solana dApp Store listing.
- **Solana dApp Store policy:** Review `PACKAGE_USAGE_STATS` and `SYSTEM_ALERT_WINDOW` permission disclosures before submitting to the Solana dApp Store.
