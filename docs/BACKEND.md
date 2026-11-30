# CounterPay Backend Plan

How the NestJS backend is built. [ARCHITECTURE.md](ARCHITECTURE.md) explains what CounterPay does and why. This document covers how the code is organised.

## Shape

One NestJS 12 codebase (ESM, TypeScript 6) with two entry points.

| Process | Entry | Role | Can settle a sale |
|---|---|---|---|
| API | `src/main.ts` | Serves HTTP | No. It does not load `VerificationModule`. |
| Worker | `src/worker.ts` | Watches the chain, no HTTP | Yes |

```
                 HTTP                              Stellar
                  │                                   │
      ┌───────────▼───────────┐          ┌────────────▼────────────┐
      │ API                   │          │ Worker                  │
      │ guard → controller    │          │ watcher → verifier      │
      │       → service       │          │ expirer, diagnostics,   │
      │                       │          │ reconciler              │
      └───────────┬───────────┘          └────────────┬────────────┘
                  │        packages/core rules        │
                  └──────────────┬────────────────────┘
                              Postgres
```

## Layers

| Layer | Rule |
|---|---|
| `packages/core` | Pure functions. No NestJS, database, network or clock. Time is passed in. |
| `src/stellar` | The only code that calls RPC or Horizon. Returns plain objects, never SDK types. |
| `src/database` | Schema, migrations, connection |
| `src/modules/*` | Controller (HTTP), service (logic and queries), request classes |
| `src/worker/*` | Jobs. Each has one `tick()` method that can be called directly in a test. |

## Folders

```
apps/backend/
  drizzle/                  Generated migrations
  src/
    main.ts  worker.ts      Entry points
    api.module.ts  worker.module.ts
    config/                 Validated environment
    common/                 Request ID, error format, public-route marker
    database/               Schema and connection
    stellar/                RPC, Horizon, addresses, payment links
    modules/
      auth/  merchants/  sales/  checkout/  payments/
      receipts/  reports/  reconciliation/  health/
    worker/
      watcher  verifier  expirer  diagnostics  job-runner
  test/                     Database, API and replay tests
packages/core/
  src/                      money, reference, verify, csv, sale-code
```

## A payment, step by step

1. **Create.** The API validates the amount, checks the receiving account and its USDC trustline, and stores a Pending sale with a random reference.
2. **Show.** Checkout returns the `M...` address, SEP-7 link, QR images and live status.
3. **Watch.** The worker reads USDC transfer events from its saved cursor. New payments and the new cursor are saved together.
4. **Verify.** The worker fetches the transaction by hash and runs the `core` rules.
5. **Settle.** In one database transaction: lock the hash, lock the sale, run the rules again on the locked rows, mark Paid, create the receipt, write the audit entry.
6. **Report.** Every total reads the `confirmed_sales` database view.

## Concurrency

| Situation | Protection |
|---|---|
| Same event read twice | Unique `(network, event_id)` |
| Two workers watching | The cursor is saved only if it still equals the one the batch started from |
| Two payments for one sale | Sale row lock, then rules run again |
| One transaction, two sales | Advisory lock on the hash, plus a unique index on the settled hash |
| Expiry against a last-second payment | One `UPDATE` that requires the watcher to be past the deadline and no unjudged payment to that address |
| Cancel against an unjudged payment | Cancel is refused while one exists |
| Double-tapped create button | Unique `(merchant, idempotency key)` |

No session-level database locks are used, so pooled Neon connections are safe.

## Worker jobs

| Job | Every | Work |
|---|---|---|
| Watcher | 2 s | Read events, store candidates, advance cursor |
| Verifier | 1 s | Judge candidates, settle |
| Expirer | 5 s | Close sales past their deadline |
| Diagnostics | 10 s | Horizon: failed and wrong-asset attempts. Never settles. |
| Reconciler | 1 h | Re-check sales not reconciled in the last day |

A job never overlaps itself. A failing job backs off up to 60 seconds and does not affect the others.

## Payment verdicts

| Verdict | Settles | Meaning |
|---|---|---|
| `PENDING` | | Not judged yet |
| `VALID` | Yes | Exact amount |
| `VALID_OVERPAID` | Yes | More than requested |
| `UNDERPAID` | No | Less than requested |
| `WRONG_ASSET` | No | Not Circle's USDC |
| `WRONG_RECIPIENT` | No | Reference matches but the address does not |
| `TX_FAILED` | No | Transaction did not succeed |
| `LATE` | No | Closed after expiry |
| `SALE_CLOSED` | No | Sale was cancelled or closed |
| `BEFORE_SALE` | No | Closed before the sale existed |
| `DUPLICATE` | No | Sale already paid, or hash already used |
| `UNMATCHED` | No | No single matching sale |
| `NEEDS_REVIEW` | No | Could not be proven, for example after a long outage |

## Tests

| Suite | Uses |
|---|---|
| `packages/core` | Plain inputs |
| Replay | Real Testnet responses saved as files |
| Database | Real Postgres started by the test run |
| API | Full NestJS app over HTTP with a fake Stellar client |
| Live | Real Testnet accounts and payments. Run on demand. |
