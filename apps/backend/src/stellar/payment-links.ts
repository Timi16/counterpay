import { Account, MuxedAccount } from '@stellar/stellar-sdk';
import { formatUnits } from '@counterpay/core';

/** The `M...` address that carries a sale's reference inside it. */
export function muxedAddress(destination: string, paymentRef: bigint): string {
  return new MuxedAccount(new Account(destination, '0'), paymentRef.toString()).accountId();
}

/** A SEP-7 link. Uses a memo rather than `M...` because more wallets read it. */
export function sep7Link(request: {
  destination: string;
  amountUnits: bigint;
  assetCode: string;
  assetIssuer: string;
  paymentRef: bigint;
  networkPassphrase: string;
  message: string;
}): string {
  const params: [string, string][] = [
    ['destination', request.destination],
    ['amount', formatUnits(request.amountUnits)],
    ['asset_code', request.assetCode],
    ['asset_issuer', request.assetIssuer],
    ['memo', request.paymentRef.toString()],
    ['memo_type', 'MEMO_ID'],
    ['msg', request.message.slice(0, 300)],
    ['network_passphrase', request.networkPassphrase],
  ];
  // encodeURIComponent, not URLSearchParams: wallets may not read "+" as a space.
  return `web+stellar:pay?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
