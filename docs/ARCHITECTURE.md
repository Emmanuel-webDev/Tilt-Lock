# Architecture

```
Android device                                   Vercel
┌──────────────────────────────┐                 ┌───────────────────────────┐
│ React Native UI (Expo)       │  HTTPS (wallet  │ /api/tilt/status          │
│  Dashboard / Overlay / Park  │  address only)  │ /api/tilt/trades          │
│                              ├────────────────►│ /api/wallet/holdings      │──► CoinGecko Pro API
│ TiltGuard (Kotlin)           │                 │ /api/swap/quote|build     │──► Jupiter
│  GuardService (foreground)   │                 │ /api/seeker/challenge|... │──► Solana RPC (SGT)
│  UsageStats, status polling  │                 └───────────────────────────┘
│  opens tiltlock://overlay    │
│ Mobile Wallet Adapter ───────┼──► Seed Vault / wallet app (signing)
└──────────────────────────────┘
```

## Decisions

- **Server computes metrics, device decides.** The server returns raw numbers. Limits and the tilt state live on the device, so limits stay private and the commitment rule (24 hour delay to loosen) cannot be bypassed by the server.
- **The service polls natively.** It does not depend on the JS runtime, so the guard works when the app is closed.
- **Duplicated evaluator.** `app/src/core/tilt.ts` and `TiltEvaluator.kt` implement the same thresholds (warn at 70 percent, tripped at 100 percent). Change both together.
- **Never trip on missing data.** A failed fetch keeps the last known level and records the error.
- **Allow-listed swap targets** so the swap endpoints cannot be used as an open proxy.

## Cost basis rule

TiltLock computes realized PnL only from DEX swaps returned by CoinGecko's wallet trades endpoint (`server/src/metrics.ts`). Selling SOL (WSOL), USDC, or USDT never produces PnL. For any other sold token, cost basis uses the quantity-weighted average of buys inside the 7-day window first; if none exist, it falls back to `average_buy_price_usd` from CoinGecko's `/pnl` endpoint and flags the trade as `estimated`; if neither exists (or no USD price is present), the sale is counted in `unpricedSells24h` and excluded from `loss24hUsd` and `losingStreak`. Plain transfers and network fees are not read.

## Module map

| Path | Responsibility |
|---|---|
| `server/src/metrics.ts` | Cost basis, realized PnL, streak, swaps per hour (pure, tested) |
| `server/src/coingecko.ts` | Authenticated client with retry, timeout and cursor paging |
| `server/src/seeker.ts` | Challenge, signature check, SGT check |
| `app/src/core/*` | Tilt evaluation and limit rules (pure, tested) |
| `app/modules/tilt-guard` | Native module: permissions, installed apps, foreground service |
| `app/src/state/guardSync.ts` | Pushes app state into the native service |
| `app/src/screens/*` | One file per screen |

## Three-minute demo script

1. (0:00) "Every trader has revenge-traded at 2 AM. Limits set in advance beat willpower."
2. (0:20) Connect through the wallet, allow permissions, pick guarded apps, set a $50 limit.
3. (1:00) Dashboard: dial, 24 hour loss, losing streak, swaps per hour, CoinGecko attribution.
4. (1:30) Demo mode: Simulate tilt, open the guarded app. The overlay takes over.
5. (2:10) Park my funds, sign in the wallet, see the lockout.
6. (2:40) Seeker perks, privacy line, close on the one-liner.
