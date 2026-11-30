# CounterPay Design

The design system and the reasoning behind it. Screens live on the [design canvas](https://claude.ai/artifact/5JnXWfELyJuKexUbNM5TMF).

## Idea

**A market morning printed in QR squares.** The square module of a QR code is the one shape everything is made from. The hero is a market scene drawn in modules, with a QR finder eye as the sun. It stays in the artwork. The interface itself is quiet: white cards, small type, line icons and one key figure per screen.

**Logo.** A round p whose counter, the enclosed space inside the letter, is a perfect square: shop counter, letter counter, QR square. It also reads as a coin with a square hole. Orange `#F0622D` on light, white on orange or green.

Every screen follows **one real sale**: CP-4ZH0JQ, Table 4, Lunch, 5.00 USDC, paid on Testnet on 29 November 2026.

## Why

| Finding | Response |
|---|---|
| None of the eight payment sites profiled shows a payment QR, a customer receipt or a payment failing | Show all three |
| Most lead with logos and scale figures | We have no customers. Show evidence instead. |
| Crypto payment pages converge on black, blue or violet, and coin art | Daylight, market colours, no coins |
| Stripe Terminal follows one coffee from reader to dashboard | Follow one sale everywhere |
| The owner's references set real product UI in a landscape, with restrained type and small black buttons | Same move with our own landscape |
| Freighter's home scanner opens on XLM. USDC → Send → Scan should stay on USDC. (Read in its source, not yet tried on a phone.) | Teach that path as three steps |
| Fake payment screenshots are used to take goods | The till says Paid only after settlement |

## Colour

| Token | Hex | Use |
|---|---|---|
| ground | `#F6F7FA` | Page |
| card | `#FFFFFF` | Surfaces |
| line | `#DDE1EC` | Hairlines |
| ink | `#161B48` | Text, primary button |
| ink-2 | `#545B7E` | Secondary text |
| cobalt | `#344ABE` | Links, focus |
| sun | `#F07834` | Logo, sun. Never text. |
| sand | `#FFE9CB` | Warm panels |
| sky | `#E3E9FB` | Cool panels |

Status is always an icon plus a word in a pill. Colour never carries it alone.

| Status | Text | Fill | Icon |
|---|---|---|---|
| Paid, Matched, Pass | `#0A6B50` | `#E2F4EC` | Check |
| Pending | `#3346C4` | `#E9EDFD` | Clock |
| Verifying, Unmatched, Duplicate, Extra | `#8A5300` | `#FFF1D6` | Clock, question, copies, plus |
| Failed, Underpaid, Wrong asset | `#B3371F` | `#FDEAE4` | Cross |
| Expired, Cancelled, Late, Not run | `#5A6180` | `#EEF0F5` | Dashed circle or clock |

The till's whole background follows the status, so it reads from two metres: ground while waiting, `#FFC24A` while verifying, `#0B5E4E` when paid.

## Type

Funnel Display for headings and amounts (500 to 600), Funnel Sans for text, Martian Mono for references and hashes. Amounts use tabular figures. App text is 14px, secondary 13px, card titles 15px, one key figure of 34 to 52px. Nothing below 13.

## Shape

Controls radius 8, cards 12, screens 14. Hairlines before shadows. One soft shadow, only for a panel over artwork. Touch targets at least 44px.

## Rules

- No Testnet wording in the interface (owner decision, 29 November 2026). Show it before anyone outside the team can sign up, for as long as the product runs on Testnet.
- No customers, logos, testimonials, prices, speed claims, "any wallet", "instant" or partnership claims.
- QR codes in designs use the non-payable sample.
- Underpaid never shows "remaining". The customer pays the full amount again.
- No control marks a sale Paid.
- Plain shop words first. Stellar detail second.
