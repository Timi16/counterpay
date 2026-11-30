# CounterPay Architecture

Status: backend and website built, connected and tested on Testnet. Not deployed. Last updated 2026-11-29.

CounterPay lets merchants take USDC payments on Stellar through a QR checkout. It verifies each payment against the original sale, issues a digital receipt and keeps accurate sales records. Version 1 runs on **Stellar Testnet only**.

The rule everything else serves: **a detected transaction is not a payment. A sale becomes Paid only after the transaction passes every check against that sale.**

## Contents

1. [Decisions](#1-decisions)
2. [Verified facts](#2-verified-facts)
3. [System overview](#3-system-overview)
4. [Payment reference and QR](#4-payment-reference-and-qr)
5. [Sale lifecycle](#5-sale-lifecycle)
6. [Detection and verification](#6-detection-and-verification)
7. [Data model](#7-data-model)
8. [API](#8-api)
9. [Screens](#9-screens)
10. [Receipts](#10-receipts)
11. [Reporting and reconciliation](#11-reporting-and-reconciliation)
12. [Security](#12-security)
13. [Failure and recovery](#13-failure-and-recovery)
14. [Testing and evidence](#14-testing-and-evidence)
15. [Build phases](#15-build-phases)
16. [Requirement coverage](#16-requirement-coverage)
17. [Risks and open items](#17-risks-and-open-items)

## 1. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| D1 | What decides that a sale is paid? | Stellar RPC. Horizon only diagnoses and cross-checks. | Horizon is nearing end-of-life. A separate source also makes reconciliation independent. |
| D2 | How is a payment tied to a sale? | One unique 63-bit number per sale, carried as a muxed `M...` address or a memo. | Works with address-only scanners and with memo-capable wallets. |
| D3 | Which QR is shown first? | The muxed address. Connect wallet and SEP-7 are alternatives. | Freighter Mobile scans it and supports Testnet. Freighter does not read SEP-7. |
| D4 | Can a merchant manually mark a sale Paid? | No. | It would break the verification rule. |
| D5 | Do partial payments add up? | No. The customer pays the full amount again and the merchant refunds the partial payment outside CounterPay. | Keeps one sale to one transaction. |
| D6 | What happens on overpayment? | The sale is Paid and the surplus is recorded separately. Confirmed volume counts the sale amount only. | The customer met the request. Totals still match sales. |
| D7 | What happens to a payment after expiry? | Flagged Late. The sale stays closed. | Expiry must mean something. The merchant can still see and refund it. |
| D8 | What happens to a payment with no valid reference? | Goes to the Unmatched list. Never matched by amount alone. | Two sales can share an amount and an address. |
| D9 | What time counts? | Ledger close time, not the time we noticed. | A slow watcher must not penalise a customer. |
| D10 | Does CounterPay hold keys or funds? | No. Payments go straight to the merchant. | Removes custody risk. |
| D11 | How does the checkout get live status? | Polls every 2 seconds. | Simple and sufficient for ledgers that close about every 5 seconds. |
| D12 | Login | Email and password through Better Auth, run inside NestJS. A six-digit emailed code confirms the address before the first sign-in and resets a password. | Merchants may not have a wallet on the till device. |
| D13 | Backend | NestJS owns all business logic, database access and Stellar network access. | One place enforces the payment rules. Modules and dependency injection make them easy to test. |
| D14 | Frontend | Next.js as the interface only. It calls the NestJS API and never touches the database. | No second path to the data. |
| D15 | Monitoring process | Same NestJS codebase, started as a separate worker process. | Shared code, but API traffic or an API crash does not stop payment detection. |
| D16 | Data | Postgres (Neon) with Drizzle. No Redis or queue in version 1. | Pending work is stored as rows, so it survives restarts. |
| D17 | API contract | Response types are kept by hand in `apps/web/lib/types.ts`, and the browser test exercises every screen against the real API. | A generated client was planned. The OpenAPI document describes requests but not yet responses. |
| D18 | Hosting | Vercel for the frontend, Railway for the NestJS API and worker. | Both backend processes must always be on. |

## 2. Verified facts

Checked on 2026-11-29 against live Testnet, the SEP-7 specification and the Freighter Mobile source at commit `0c23d0a`.

| Fact | Evidence |
|---|---|
| Testnet USDC issuer is `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` | [Circle's contract addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses) |
| Testnet USDC contract is `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | Horizon asset record |
| SDF's Testnet RPC emits `transfer` events for classic USDC payments | Live `getEvents` query |
| A memo appears in the event as `to_muxed_id` with a string value | Transaction `c2c90da1…4401` |
| A muxed destination appears as `to_muxed_id` with a `u64` value | Transaction `8c2049e4…a9a5` (a different token) |
| `getTransaction` returns status, ledger, close time, envelope and contract events | Live query |
| RPC keeps 120,960 ledgers, about 7 days | Live `getHealth` |
| Horizon returns the memo, the muxed ID and failed payments | Live queries with `include_failed=true` |
| Other Testnet assets also use the code "USDC" | Transaction `8c2049e4…a9a5`, issuer `GCZC3VUB…X66YU` |
| Freighter Mobile supports Testnet and scans G, M, C, W and federation addresses, plus WalletConnect links | `qrValidation.ts` |
| Freighter Mobile does not read `web+stellar:` links | No match in its source |
| Freighter's muxed-address block applies to custom tokens, so classic USDC should send to an `M...` address | `TransactionAmountScreen.tsx`, `transactionService.ts`. Not yet tried on a phone. |
| Freighter's home scanner opens the send screen on XLM, not USDC | `useHomeQrCodeScanner.tsx` |
| Circle's faucet gives 20 Testnet USDC per address every 2 hours | [faucet.circle.com](https://faucet.circle.com/) |

Not confirmed: any mobile wallet that supports both SEP-7 scanning and Testnet. See [R1](#17-risks-and-open-items).

## 3. System overview

```
 Merchant dashboard     Customer checkout     Public receipt
          └────────────────────┼────────────────────┘
                               │
                     Next.js frontend (UI only)
                               │  /api, same-origin proxy
                               │
 ┌──────────── NestJS backend, one codebase ────────────┐
 │                                                      │
 │   API process                 Worker process         │
 │   auth, merchants,            watcher, verifier,     │
 │   sales, checkout,            expirer, diagnostics,  │
 │   receipts, reports           reconciler             │
 │                                                      │
 └─────────┬──────────────────────────┬─────────────────┘
           │                          │
        Postgres               Stellar RPC, Horizon
```

Both processes use the database. The worker does all payment monitoring. The API contacts Stellar only to check receiving accounts, build unsigned payments and run an on-demand reconciliation.

| Part | Responsibility |
|---|---|
| **Frontend** | Screens and wallet connection only. No database access, payment verification or business rules. |
| **API process** | Login, sale creation, checkout data, receipts, reports. Never decides that a sale is paid. |
| **Watcher** | Reads USDC transfers from RPC, stores candidate payments, saves its position. |
| **Verifier** | Re-fetches each candidate by hash, applies the rules, settles the sale. |
| **Expirer** | Closes sales once the watcher has passed their deadline. |
| **Diagnostics** | Finds failed and wrong-asset attempts on addresses with open sales. Cannot settle a sale. |
| **Reconciler** | Compares settled sales with Horizon. |

### NestJS modules

| Module | Contents | Loaded by |
|---|---|---|
| `ConfigModule` | Environment settings, validated at startup | Both |
| `DatabaseModule` | Connection, schema, transactions | Both |
| `StellarModule` | RPC and Horizon clients, muxed addresses, payment links, unsigned payments | Both |
| `AuthModule` | Better Auth routes, session guard | API |
| `MerchantsModule` | Settings, account and trustline checks, address proof | API |
| `SalesModule` | Create, list, cancel | API |
| `CheckoutModule` | Public checkout data and QR contents | API |
| `PaymentsModule` | Payment records, needs-attention lists | Both |
| `ReceiptsModule` | Receipt creation (worker), viewing and PDF (API) | Both |
| `ReportsModule` | Totals, daily summary, CSV | API |
| `WatcherModule` | Event polling and saved position | Worker |
| `VerificationModule` | Verification and settlement | Worker |
| `ExpiryModule` | Sale expiry | Worker |
| `DiagnosticsModule` | Failed and wrong-asset attempts | Worker |
| `ReconciliationModule` | Sale and chain comparison | Both |
| `HealthModule` | API status and worker heartbeat | Both |

`VerificationModule` is the only module that can settle a sale, and the API process does not load it. No HTTP request can therefore mark a sale Paid.

Request handling uses standard NestJS pieces: a guard for sessions and merchant ownership, a validation pipe, rate limiting, one error format, and structured logs with a request ID. The worker runs each job in its own loop that cannot overlap itself.

### Layout

```
counterpay/
  apps/
    web/            Next.js frontend
    backend/        NestJS
      src/
        main.ts     Starts the API
        worker.ts   Starts the worker, no public routes
        modules/    Modules listed above
  packages/
    core/           Sale rules and verification. No network, database or NestJS.
  docs/
```

The frontend forwards `/api` to NestJS, so session cookies stay on one origin. Better Auth needs the raw request body, so its routes are excluded from NestJS body parsing.

Keeping `core` free of network calls and NestJS means every payment outcome can be tested without the chain.

## 4. Payment reference and QR

Each sale has three identifiers:

| Identifier | Example | Use |
|---|---|---|
| Sale ID | `CP-7F3K2Q` | Shown to people, printed on receipts |
| Payment reference | `4821937750192837465` | On-chain match. Random, unique across all merchants, 1 to 2^63−1. |
| Checkout token | 128-bit random | Public checkout URL |

The reference is random rather than sequential so that it cannot be guessed and does not reveal sales volume. It is handled as a string or big integer, never as a JavaScript number.

### Checkout options

| Option | QR contains | Prefilled | Customer enters |
|---|---|---|---|
| **Scan address** (default) | `M...` address built from the merchant's `G...` and the reference | Destination, reference | Asset and amount |
| **Connect wallet** | Freighter browser extension button on the customer page. WalletConnect is not built. | Everything | Approval only |
| **SEP-7** | `web+stellar:pay` link | Everything | Approval only |

**Connect wallet.** After the wallet connects, the server builds an unsigned payment from the customer's account. It carries the reference and an upper time bound equal to the sale expiry, so the network rejects a late submission. The customer signs and submits.

**SEP-7.** Uses `destination` (the `G...` address), `amount`, `asset_code`, `asset_issuer`, `memo`, `memo_type=MEMO_ID` and the Testnet `network_passphrase`. There is no `callback`, so the wallet submits directly.

The scan screen shows the amount in large type, states "Send USDC, not XLM" and warns that the amount must be exact.

### Accepted reference formats

| On-chain form | Accepted |
|---|---|
| Muxed destination ID | Yes |
| `MEMO_ID` | Yes |
| `MEMO_TEXT` containing exactly the decimal reference | Yes, for customers who type it |
| `MEMO_HASH`, `MEMO_RETURN`, any other text | No |
| Muxed ID and memo naming different sales | No. Goes to Unmatched. |

## 5. Sale lifecycle

```
            valid payment
 Pending ───────────────────► Paid
    │
    ├── deadline passed, no attempt ─────► Expired
    ├── deadline passed, bad attempt ────► Failed
    └── merchant cancels ────────────────► Cancelled
```

Paid, Expired, Failed and Cancelled are final. A bad attempt does not close the sale. The customer can retry until the deadline.

The checkout adds two display states that are not stored as sale statuses:

| Display | When |
|---|---|
| Verifying | A candidate payment exists and has not been judged |
| Checking final payments | The countdown has ended but the watcher has not yet passed the deadline |

Amount, asset, address, reference and expiry cannot change after creation. The address is copied from merchant settings or entered for that sale. Later settings changes do not affect it.

## 6. Detection and verification

### Detection

1. The watcher calls `getEvents` from its saved position, filtered to the USDC contract and `transfer` events.
2. It keeps transfers whose destination belongs to a sale, or whose reference matches one.
3. It stores each as a payment, unique by network and event ID. Seeing the same event again changes nothing.
4. It saves the payments and the new position in the same database transaction.

The contract filter covers all merchants with one query, so load does not grow with each merchant.

### Verification rules

The verifier fetches the transaction by hash and reads the received amount from its transfer events. This also gives the correct amount for path payments, where the sent and received amounts differ.

| # | Check | If it fails |
|---|---|---|
| V1 | Transaction status is `SUCCESS` | `TX_FAILED` |
| V2 | RPC reports the Testnet passphrase | Worker stops |
| V3 | Asset matches the USDC contract and issuer | `WRONG_ASSET` |
| V4 | Reference is valid and matches exactly one sale | `UNMATCHED` |
| V5 | Recipient is the address stored on that sale | `WRONG_RECIPIENT` |
| V6 | Transaction hash has not settled another sale | `DUPLICATE` |
| V7 | The sale is not already Paid | `DUPLICATE` |
| V8 | Ledger close time is no later than expiry | `LATE` |
| V9 | The sale is still Pending | `SALE_CLOSED` |
| V10 | Ledger close time is no more than 60 seconds before creation (allows clock drift) | `BEFORE_SALE` |
| V11 | Received amount is at least the sale amount | `UNDERPAID` |

All pass with the exact amount: `VALID`. All pass with more: `VALID_OVERPAID`. Every check is stored with its result so a merchant can see why a payment was rejected.

Amounts are integers in units of 0.0000001 USDC. Floating-point numbers are never used for money.

A transaction that contains several transfers can settle at most one sale. Any other matching transfer in it becomes `DUPLICATE`.

### Settlement

One database transaction:

1. Lock the sale row and confirm it is Pending.
2. Save the payment verdict.
3. Set the sale to Paid with the hash, ledger close time and received amount.
4. Create the receipt.
5. Write the audit entry.

If any step fails, none apply. Stellar ledgers are final, so one successful ledger is enough.

### Outcomes

| What happens | Sale | Counted in totals |
|---|---|---|
| Exact valid payment | Paid | Yes |
| Overpaid | Paid, surplus recorded | Yes, sale amount only |
| Underpaid | Stays Pending | No |
| Wrong asset, including counterfeit USDC | Stays Pending | No |
| Failed transaction | Stays Pending | No |
| Late | Stays Expired or Failed | No |
| Second payment on a paid sale | Stays Paid | No, flagged Duplicate |
| Missing or unknown reference | No sale affected | No, Unmatched |

### Diagnostics

Failed transactions produce no transfer event, and the contract filter hides other assets. For addresses with open sales, the diagnostics job reads Horizon account payments with `include_failed=true&join=transactions`. It records failed and wrong-asset attempts so the checkout can explain the problem. It has no path to settlement.

### Expiry

A sale expires only when the watcher has fully processed a ledger that closed **after** the deadline, and no candidate for that sale is waiting for a verdict. Otherwise a payment made in the last second could be rejected. If the watcher is behind, expiry waits.

## 7. Data model

Merchant-owned tables carry `merchant_id`. Times are stored in UTC.

**merchants**: id, name, email, default_address, timezone, default_expiry_minutes, created_at. Login tables are managed by Better Auth.

**sales**

| Column | Notes |
|---|---|
| id, merchant_id | |
| sale_code | Unique, for example `CP-7F3K2Q` |
| payment_ref | bigint, unique |
| checkout_token | Unique |
| amount_units | bigint, greater than 0 |
| asset_contract, asset_issuer, network | Copied at creation |
| destination | `G...` address, copied at creation |
| merchant_reference, description | Optional |
| status | pending, paid, expired, failed, cancelled |
| created_at, expires_at | |
| settled_payment_id | Unique, null until Paid |
| settled_tx_hash | Unique with network, null until Paid |
| received_units, surplus_units, paid_at | paid_at is ledger close time |

A database check requires the hash, payment, received amount and paid_at to be present when status is paid, and the hash and payment to be empty otherwise.

**payments**

| Column | Notes |
|---|---|
| id, sale_id | sale_id is null when Unmatched |
| network, event_id | Unique together |
| tx_hash, ledger, ledger_closed_at | |
| from_address, to_address, reference_type, reference_value | |
| asset_contract, amount_units | |
| source | rpc or horizon_diagnostic. Only rpc rows can settle. |
| verdict, checks | Outcome and each check result |
| first_seen_at, verified_at | |

Diagnostic rows use the Horizon operation ID, prefixed to avoid clashing with RPC event IDs.

**receipts**: id, sale_id (unique), receipt_number, public_token (unique), snapshot, issued_at.

**watcher_state**: network, cursor, last_processed_ledger, last_processed_closed_at, updated_at.

**reconciliation_results**: id, sale_id, run_at, result, differences.

**audit_log**: id, merchant_id, sale_id, actor, action, before, after, at.

The unique constraints enforce duplicate protection, so it holds even if two workers run at once.

## 8. API

Served by the NestJS API process. The OpenAPI document is available at `/api/docs` outside production. Better Auth serves its own routes under `/api/auth`.

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/sales` | Merchant | Create a sale |
| `GET /api/sales` | Merchant | List, search, filter |
| `GET /api/sales/:code` | Merchant | Sale, attempts and audit history |
| `POST /api/sales/:code/cancel` | Merchant | Cancel a Pending sale |
| `GET /api/payments/needs-attention` | Merchant | Payments to review, with the open count |
| `POST`, `DELETE /api/payments/:id/review` | Merchant | Hide a payment from the queue, or put it back. Changes no sale or total. |
| `GET`, `PATCH /api/merchant` | Merchant | Settings |
| `POST /api/merchant/addresses/challenge` | Merchant | Message to sign |
| `POST /api/merchant/addresses/prove` | Merchant | Prove control of an address |
| `GET /api/checkout/:token/qr.svg` | Public | QR image |
| `GET /api/checkout/:token` | Public | Amount, QR payloads, expiry, status |
| `POST /api/checkout/:token/transaction` | Public | Build an unsigned payment for a connected wallet |
| `GET /api/receipts/:token` | Public | Receipt |
| `GET /api/receipts/:token/pdf` | Public | Receipt PDF |
| `GET /api/reports/summary` | Merchant | Totals and status groups for a period |
| `GET /api/reports/daily` | Merchant | Daily summary |
| `GET /api/reports/confirmed` | Merchant | Confirmed payments in order |
| `GET /api/reports/not-counted` | Merchant | Payments left out of the total, and why |
| `GET /api/reports/sales.csv` | Merchant | CSV |
| `GET /api/reports/reconciliation` | Merchant | Sale and chain comparison |
| `POST /api/reconciliation/run` | Merchant | Compare sales not checked in the last day |
| `POST /api/reconciliation/sales/:code` | Merchant | Compare one sale now |
| `/api/auth/*` | Public | Sign up, sign in, confirm email, reset password |
| `GET /api/health` | Public | API and worker status |

No endpoint can set a sale to Paid.

Sale creation accepts an idempotency key, so a double tap creates one sale. Unmatched payments are shown only to merchants whose saved address received them. Because more than one merchant could save the same address, each address is tied to the first merchant that proves control by signing a message. Unproven addresses can create sales but cannot see the Unmatched list.

## 9. Screens

| Screen | Contents |
|---|---|
| Sign in and sign up | Email and password |
| Settings | Business name, receiving address, timezone, default expiry |
| Home | Today's confirmed volume and count, status counts, recent sales, watcher health |
| New sale | Amount, receiving address, merchant reference, expiry |
| Checkout | Amount, three payment options, countdown, live status, what went wrong if an attempt failed |
| Payment confirmed | Amount, time, hash with explorer link, receipt |
| Sales | Search by sale ID, reference or hash. Filter by status, date and amount. |
| Sale detail | Request beside the verified transaction, check results, attempts, audit history |
| Needs attention | Unmatched, late, duplicate and overpaid payments |
| Reports | Period totals, daily summary, CSV, reconciliation |
| Public receipt | View, download, share |

Settings and sale creation check that the receiving account exists and has an authorised USDC trustline. Without one, every payment would fail.

The checkout works on a phone held by the customer and on a till screen facing them. Status is shown in words as well as colour.

## 10. Receipts

A receipt is created during settlement, never before. Its contents are a fixed snapshot, so later settings changes do not alter it.

Contents: receipt number, business name, sale ID, amount requested, amount received, surplus if any, asset and issuer, payment time, merchant reference, payment reference, sender, recipient, transaction hash with explorer link, and a clear Testnet label.

Merchants and customers can view it at an unguessable link, download a PDF, or share the link.

## 11. Reporting and reconciliation

Every total, summary and CSV reads from **one confirmed-sales query**: sales with status Paid joined to their settled payment with a `VALID` or `VALID_OVERPAID` verdict. No screen calculates its own total.

| Report | Definition |
|---|---|
| Confirmed payments | Number of rows in the confirmed-sales query |
| Confirmed volume | Sum of sale amounts in that query |
| Surplus received | Reported separately |
| Status groups | All sales by status, by creation date, kept apart from confirmed totals |
| Daily summary | Count, volume, average, first and last payment, plus counts of other statuses |

Confirmed totals use `paid_at`. Days follow the merchant's timezone, with the end of a period exclusive so no payment is counted in two days.

CSV columns: sale_id, merchant_reference, status, amount_requested, confirmed_amount, amount_received, asset, created_at_utc, expires_at_utc, paid_at_utc, tx_hash, payment_reference. Paid sales appear by payment day and others by creation day. The confirmed amount column is filled only for Paid sales, so summing it always equals confirmed volume. Amounts are written in full, and times include the timezone.

### Reconciliation

For each Paid sale the reconciler fetches the stored hash from Horizon and compares status, asset, recipient, reference, amount and close time.

| Result | Meaning |
|---|---|
| Matched | All fields agree |
| Mismatch | At least one field differs. Differences are listed. |
| Not found | Horizon has no such transaction |
| Unavailable | Horizon could not be reached. Retried later. |

Transfers that no sale accounts for appear in the needs-attention list. Reconciliation reports problems and never changes a sale's status. The worker checks hourly for sales not compared in the last day, and merchants can run it on demand.

## 12. Security

- No private keys are stored or handled.
- Every merchant query is limited to that merchant's data, with tests for cross-merchant access.
- Checkout and receipt links use 128-bit random tokens and expose no merchant email or other sales.
- Sale creation, sign-in and public endpoints are rate limited.
- The asset issuer and contract come from server configuration, never from the request.
- The network is checked at startup. Testnet and mainnet settings cannot be mixed.
- CSV cells starting with `=`, `+`, `-` or `@` are escaped so spreadsheets do not run them.
- Confirming an email needs the code and the password together. Otherwise an owner could confirm an account a stranger opened with their address, and the stranger could change the receiving address.
- An unconfirmed account is replaced by the next sign-up with that address.
- Codes are stored hashed, last 10 minutes and allow 5 tries. One per minute and six per hour for each address, whether or not it has an account.
- Secrets stay in environment variables and out of the repository.

Backend configuration: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `STELLAR_NETWORK_PASSPHRASE`, `STELLAR_RPC_URL`, `HORIZON_URL`, `USDC_ISSUER`, `APP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`.

Frontend configuration: `BACKEND_URL`, `WALLETCONNECT_PROJECT_ID`. The frontend holds no secrets.

## 13. Failure and recovery

| Failure | Response |
|---|---|
| API is down | Payment detection continues in the worker. The frontend retries. |
| Worker restarts | Resumes from the saved position. Repeated events are ignored. |
| Two workers run | A worker saves its position only if no other moved it first. Constraints protect settlement. |
| RPC is down | Retries with increasing delay. Checkout shows that confirmation is delayed. Expiry waits. |
| Horizon is down | Settlement continues. Diagnostics and reconciliation retry. |
| Worker is offline for more than 7 days | Horizon supplies the missing hashes. Where RPC no longer holds a transaction, the sale is flagged for review and not settled. |
| RPC finds an event before the transaction is available | Stays unverified and retries |
| Testnet reset | Watcher detects that the latest ledger is below its saved one, stops and alerts. Old records are kept and labelled. |

The worker writes a heartbeat with its ledger lag. The dashboard warns when lag exceeds 60 seconds.

## 14. Testing and evidence

| Level | Covers |
|---|---|
| Unit (`core`) | Every verification rule and outcome, boundary times, amount limits, reference formats |
| API | NestJS end-to-end tests: guards, validation, merchant isolation, no route to settlement |
| Database | Unique constraints, two settlements at once, expiry race, atomic rollback |
| Replay | Saved Testnet responses: memo, muxed, counterfeit USDC, failed transaction |
| End to end (Testnet) | Scripted customer account paying in each success and failure case |
| Manual | A phone scanning each QR option |
| Reporting | Totals, daily summary and CSV all agree with each other and with Horizon |

### Required demonstrations

| # | Demonstration | Evidence |
|---|---|---|
| E1 | Three successful USDC payments through different sales | Hashes, saved Horizon responses, receipts |
| E2 | At least one payment made by scanning with a phone wallet | Screen recording |
| E3 | Underpaid | Hash, sale still Pending |
| E4 | Wrong asset (XLM) and counterfeit USDC | Hashes, verdicts |
| E5 | Failed transaction | Hash, verdict |
| E6 | Late payment | Hash, verdict |
| E7 | Second payment on a paid sale | Both hashes, total counted once |
| E8 | Same event processed twice | Test log |
| E9 | Worker restarted mid-payment | Log, sale becomes Paid |
| E10 | Daily summary and CSV | Files matching the dashboard |
| E11 | Reconciliation | Report showing matched sales |
| E12 | Full workflow | One recording from sale creation to reconciliation |

Save raw responses and screenshots in `docs/evidence/`. A Testnet reset erases the on-chain copies.

Documentation to deliver: README with setup, this document, a merchant guide, a demo script and the evidence log.

## 15. Build phases

| Phase | Work | Done when |
|---|---|---|
| 0. Wallet test | Scan all three QR options on a phone | One real USDC payment is seen with its reference in RPC and Horizon |
| 1. Backend foundation | NestJS project, schema, login, references, sale creation, verification rules | A sale can be created through the API and every outcome in section 6 has a passing test |
| 2. Worker | NestJS worker process: watch, verify, settle, expire, diagnose, recover | A Testnet payment turns a sale Paid, including across a restart |
| 3. Frontend | Next.js login, settings, sales, checkout, receipts | Full flow works from a phone |
| 4. Reporting | Totals, daily summary, CSV, reconciliation | All outputs agree with Horizon |
| 5. Proof | Demonstrations, documentation, deployment | E1 to E12 complete |

Phase 0 comes first because its result can change the default QR.

## 16. Requirement coverage

| Requirement | Sections |
|---|---|
| Unique sale IDs, references, expiry | 4, 5, 7 |
| Amount and receiving address entry | 7, 9 |
| Payment details and QR | 4 |
| Testnet USDC monitoring and matching | 6 |
| Verification of recipient, asset, amount, status, reference | 6 |
| Automatic Pending to Paid | 5, 6 |
| Expired, incorrect and insufficient payments | 5, 6 |
| Hash storage and duplicate prevention | 6, 7 |
| Dashboard, checkout, live status, confirmation | 9 |
| Receipts: contents, view, download, share | 10 |
| Search, filter, individual records | 8, 9 |
| Status groups, totals, daily summary, CSV | 11 |
| Excluding unconfirmed sales from totals | 11 |
| Sale to transaction comparison | 11 |
| Testing, three payments, full demonstration | 14 |

## 17. Risks and open items

| # | Risk | Plan |
|---|---|---|
| R1 | No confirmed mobile wallet scans SEP-7 on Testnet | The muxed address is the default. Try other wallets in Phase 0. |
| R2 | The muxed QR does not prefill the amount or asset | Clear checkout instructions, retries allowed, Connect wallet as the fully prefilled option |
| R3 | Freighter may behave differently on a phone than its source suggests | Phase 0 test before other work |
| R4 | A wallet may reject `M...` addresses | Offer SEP-7, Connect wallet, or the `G...` address with the reference as a memo |
| R5 | Horizon is retired | Only diagnostics and reconciliation depend on it. Both sit behind one client. |
| R6 | A different RPC provider may not emit classic events | Startup check confirms USDC events are present |
| R7 | Testnet reset | Save evidence as it is produced |

Needed from the project owner before the matching phase:

- Phase 0: a phone with Freighter Mobile on Testnet, and Testnet USDC from Circle's faucet
- Phase 1: a Neon account
- Phase 2: a Railway account
- Phase 3: a WalletConnect (Reown) project ID and a Vercel account

## Sources

- [SEP-7 specification](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0007.md)
- [Freighter Mobile source](https://github.com/stellar/freighter-mobile)
- [RPC getEvents reference](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getEvents)
- [Stellar data APIs and Horizon status](https://developers.stellar.org/docs/data/apis)
- [Horizon to RPC migration](https://developers.stellar.org/docs/data/apis/migrate-from-horizon-to-rpc)
- [Circle USDC contract addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
- [Circle faucet](https://faucet.circle.com/)
