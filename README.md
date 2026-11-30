# CounterPay

Accept USDC on Stellar with a QR code. CounterPay verifies each payment against its sale, issues a receipt and keeps the sales record.

Version 1 runs on **Stellar Testnet only**. The backend and website are built, connected and tested with real Testnet payments.

- [Architecture](docs/ARCHITECTURE.md): what it does and why
- [Backend](docs/BACKEND.md): how the API and worker are organised
- [Design](docs/DESIGN.md): look, words and motion
- [Evidence](docs/evidence/2026-11-29/README.md): Testnet payments anyone can check

## Run it

Needs Node 22 or newer and pnpm. Postgres is bundled for development.

```bash
pnpm install
pnpm build
pnpm start
```

Open `http://localhost:3000`. Create an account, then add a Stellar Testnet address that has a USDC trustline. Control-C stops everything. Data stays in `apps/backend/.pgdata`.

### Email codes

New accounts confirm their email with a code. Put a [Resend](https://resend.com) API key in `apps/backend/.env` as `SMTP_PASSWORD`, then restart. Resend's test sender only reaches your own Resend address, so verify a domain and set `MAIL_FROM` before anyone else signs up. Without a key, the API prints codes in the terminal. Any other SMTP server works through `SMTP_HOST`, `SMTP_PORT` and `SMTP_USER`.

`pnpm start` writes `apps/backend/.env` the first time, with a new login secret. If the API is not on port 4000, set `BACKEND_URL` before `pnpm build`, because the website fixes it at build time.

## Layout

| Folder | Contents |
|---|---|
| `packages/core` | Payment rules. No network, database or framework. |
| `apps/backend` | NestJS API and worker |
| `apps/web` | Next.js website: landing page, dashboard, till, customer page, receipt |
| `design` | Screens, artwork, logo and motion source |

## Test it

```bash
pnpm test                            # needs no network
cd apps/backend && pnpm live         # real Testnet payments through the API, about 6 minutes
cd apps/web && pnpm e2e              # real Testnet payments through a browser, about 4 minutes. Needs Chrome.
```

Run `pnpm build` first for the last two, and again after `pnpm e2e`, which rebuilds the website for its own port.
