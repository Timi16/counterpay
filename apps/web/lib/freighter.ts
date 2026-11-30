'use client';

import { api } from './api';

const RPC = process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? 'https://soroban-testnet.stellar.org';

/** Is the Freighter browser extension here? */
export async function hasFreighter(): Promise<boolean> {
  try {
    const { isConnected } = await import('@stellar/freighter-api');
    return (await isConnected()).isConnected;
  } catch {
    return false;
  }
}

/** The server builds the payment, the wallet signs it, the network receives it. */
export async function payWithFreighter(token: string): Promise<void> {
  const freighter = await import('@stellar/freighter-api');
  const access = await freighter.requestAccess();
  if (access.error) throw new Error('Freighter did not give access. Nothing was sent.');
  const built = await api<{ transaction: string; networkPassphrase: string }>(`/checkout/${token}/transaction`, {
    method: 'POST',
    body: { account: access.address },
  });
  const signed = await freighter.signTransaction(built.transaction, {
    networkPassphrase: built.networkPassphrase,
    address: access.address,
  });
  if (signed.error) throw new Error('The payment was not signed. Nothing was sent.');
  const response = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'sendTransaction', params: { transaction: signed.signedTxXdr } }),
  }).catch(() => null);
  const result = response?.ok ? ((await response.json()) as { result?: { status?: string } }) : null;
  const status = result?.result?.status;
  if (status === 'ERROR') throw new Error('The network refused the payment. Nothing was sent. Try again.');
  if (status === 'TRY_AGAIN_LATER') throw new Error('The network is busy. Nothing was sent. Try again in a moment.');
  // Anything else may have been sent. The page shows what really arrived.
  if (status !== 'PENDING' && status !== 'DUPLICATE') {
    throw new Error('We could not tell whether the payment was sent. Wait here before trying again.');
  }
}
