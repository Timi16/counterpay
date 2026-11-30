# Testnet evidence, 29 November 2026

30 of 30 checks passed. The built API and worker ran against live Stellar Testnet with throwaway accounts.

- Merchant: [`GAC3I7WPJF7P7UFFPNDKHGARLE4X7LJZ4YLZIEYUGKJ4JOKWYATAOZZG`](https://stellar.expert/explorer/testnet/account/GAC3I7WPJF7P7UFFPNDKHGARLE4X7LJZ4YLZIEYUGKJ4JOKWYATAOZZG)
- Customer: [`GBXXR3BRYKZKL5UKAH7NNBKLW2DJK3VUHERQMTP5V357465XTNU3WOHN`](https://stellar.expert/explorer/testnet/account/GBXXR3BRYKZKL5UKAH7NNBKLW2DJK3VUHERQMTP5V357465XTNU3WOHN)

Payments were signed and submitted by a script, not scanned with a phone wallet. The phone test is still to be done.

Testnet resets erase transactions, so the Horizon responses are saved here as `payment-*-horizon.json`.

## Checks

| Check | Result | Outcome | Sale | Transaction |
|---|---|---|---|---|
| Receiving account without a USDC trustline is refused | Pass | receiver_no_trustline |  |  |
| Receiving account with a trustline is accepted | Pass | GAC3I7WP… |  |  |
| Success 1: payment to the M-address | Pass | paid | CP-4ZH0JQ | [`26cda0d6…`](https://stellar.expert/explorer/testnet/tx/26cda0d67236f9d7e1d5b73d3e1ecc6a4544caea7eeb87891a7ea1f975c74eb6) |
| Success 2: SEP-7 style, MEMO_ID | Pass | paid | CP-B6DHEY | [`fec22ea8…`](https://stellar.expert/explorer/testnet/tx/fec22ea86b546c3a67bfa3c562cb83918aca2cd727015e7b41ae2b8f075c4cbd) |
| Success 3: wallet transaction built by CounterPay | Pass | paid | CP-12WT1C | [`4f8b827e…`](https://stellar.expert/explorer/testnet/tx/4f8b827e3510092d5fec89748084ba4852a257abfb68c0961a20d2ac747ebe49) |
| Success 4: fee paid by someone else (fee bump) | Pass | paid | CP-WPMH6N | [`a4610bca…`](https://stellar.expert/explorer/testnet/tx/a4610bcad17a3181f844d15134e225e7634b3f78d98d3ac33eaabd1f96582d0b) |
| Success 5: customer pays XLM, merchant receives USDC | Pass | paid | CP-6WMN81 | [`84749488…`](https://stellar.expert/explorer/testnet/tx/84749488b574959b81344557650a8230fc49b708027b7adf68b429ffa6e3467e) |
| Overpaid sale is Paid with a surplus | Pass | paid | CP-CZED1J | [`68fa3e84…`](https://stellar.expert/explorer/testnet/tx/68fa3e84a5941ae836e9cf33d601cc45db3f8a33015f3786d84773ad2f20417e) |
| Surplus is recorded | Pass | 0.40 | CP-CZED1J |  |
| Nothing settles while the worker is down | Pass | pending | CP-7QTXH6 | [`43d78234…`](https://stellar.expert/explorer/testnet/tx/43d782342b29c00ee52c84ec89f1ba3349c5d305511fbb021188aaa6f042683a) |
| Payment settles after the worker restarts | Pass | paid | CP-7QTXH6 | [`43d78234…`](https://stellar.expert/explorer/testnet/tx/43d782342b29c00ee52c84ec89f1ba3349c5d305511fbb021188aaa6f042683a) |
| Second payment on a paid sale | Pass | DUPLICATE | CP-4ZH0JQ | [`af57147e…`](https://stellar.expert/explorer/testnet/tx/af57147e92e4d8870d151dbd8317f1422aa288fd001662201ddc7f2cbacc7c68) |
| Underpaid by the smallest unit | Pass | UNDERPAID | CP-T551NV | [`dd2b4ef7…`](https://stellar.expert/explorer/testnet/tx/dd2b4ef7255dffaa77b1702cca9ddb49faf5bfae9ea289ad0cb854224f52fcf0) |
| XLM instead of USDC | Pass | WRONG_ASSET | CP-T551NV | [`931eccab…`](https://stellar.expert/explorer/testnet/tx/931eccab6a4e28931e7d1e2312e3920c29633cf89083c8b93c4ce1624d064ae3) |
| Counterfeit USDC | Pass | WRONG_ASSET | CP-T551NV | [`84235f54…`](https://stellar.expert/explorer/testnet/tx/84235f54e694439dffaaf66283604eb0b1890091b083e50594611950b454dd51) |
| Failed transaction | Pass | TX_FAILED | CP-T551NV | [`931d8cef…`](https://stellar.expert/explorer/testnet/tx/931d8cef26bfa749d497bc7f6480ba39f96e6f6e71f7a9834d1825c46686c3f3) |
| Sale stays open after bad attempts | Pass | pending | CP-T551NV |  |
| Correct retry is accepted | Pass | paid | CP-T551NV | [`22646f7d…`](https://stellar.expert/explorer/testnet/tx/22646f7d25e1f1acfd21d4039d21e9c20fe5ba0cf1400c1d8b64da5a8a161e58) |
| Right amount and address but no reference | Pass | UNMATCHED | CP-TDPJ65 | [`f061223b…`](https://stellar.expert/explorer/testnet/tx/f061223b98e442b2c387e6270d001b5e685f2dd06784e1510f5820f5b259eb15) |
| Its sale is not paid | Pass | pending | CP-TDPJ65 |  |
| Unpaid sale expires | Pass | expired | CP-8TASAH |  |
| Sale with a bad attempt ends as failed | Pass | failed | CP-9C8FNP | [`47f81c19…`](https://stellar.expert/explorer/testnet/tx/47f81c19a693cc97cb3111e6a12029ba26835b70d170e6b2eebb8942fc7b68d0) |
| Payment after expiry | Pass | LATE | CP-8TASAH | [`92a90667…`](https://stellar.expert/explorer/testnet/tx/92a906675eb54a1dbfec4c3baf8ce3d212e0cbe0bb29ed8570bf4163276b619d) |
| Expired sale stays expired | Pass | expired | CP-8TASAH |  |
| Receipt carries the right transaction | Pass | 26cda0d6… | CP-4ZH0JQ |  |
| Confirmed volume counts verified sales only | Pass | 19.10 |  |  |
| Confirmed count | Pass | 8 |  |  |
| Daily summary agrees | Pass | 19.10 |  |  |
| CSV confirmed amounts add up | Pass | 19.10 |  |  |
| Every paid sale matches Horizon | Pass | 8 matched |  |  |

## Files

| File | Contents |
|---|---|
| `results.json` | Every check, with full hashes |
| `payment-*-horizon.json` | The transaction as Horizon reported it |
| `receipt.json`, `receipt.pdf` | A receipt |
| `qr-address.svg`, `qr-sep7.svg` | QR codes for one sale. Expired. |
| `summary.json`, `daily.json`, `sales.csv` | Reports |
| `reconciliation.json` | Each paid sale compared with Horizon |
| `needs-attention.json` | Payments that did not settle, and why |
| `api.log`, `worker.log` | Process output |
