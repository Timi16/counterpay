/**
 * The payment reference ties an on-chain payment to a sale. It is a positive
 * 63-bit integer, so it fits a muxed account ID, a MEMO_ID and a Postgres bigint.
 */
export const MAX_REFERENCE = 9_223_372_036_854_775_807n;

export type ReferenceSource = 'muxed' | 'memo_id' | 'memo_text';

export interface ReferenceCandidate {
  source: ReferenceSource;
  value: bigint;
}

/** Builds a reference from 8 random bytes. */
export function referenceFromBytes(bytes: Uint8Array): bigint {
  if (bytes.length !== 8) throw new Error('A reference needs exactly 8 bytes.');
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  value &= MAX_REFERENCE;
  return value === 0n ? 1n : value;
}

/** Reads a canonical decimal reference. Anything else is not a reference. */
export function parseReference(text: string): bigint | null {
  if (!/^[1-9]\d{0,18}$/.test(text)) return null;
  const value = BigInt(text);
  return value <= MAX_REFERENCE ? value : null;
}

export interface TransactionMemo {
  type: 'none' | 'text' | 'id' | 'hash' | 'return';
  value: string | null;
}

/**
 * Lists every reference a payment carries.
 *
 * `toMuxedId` is the event's `to_muxed_id`. The network fills it from the muxed
 * destination or, when there is none, from the memo. A payment can therefore
 * carry two different references, and the caller must check both.
 */
export function referenceCandidates(
  toMuxedId: bigint | string | null,
  memo: TransactionMemo,
): ReferenceCandidate[] {
  const found: ReferenceCandidate[] = [];
  if (memo.value !== null && (memo.type === 'id' || memo.type === 'text')) {
    const value = parseReference(memo.value);
    if (value !== null) {
      found.push({ source: memo.type === 'id' ? 'memo_id' : 'memo_text', value });
    }
  }
  if (typeof toMuxedId === 'bigint') {
    const value = parseReference(toMuxedId.toString());
    if (value !== null && !found.some((c) => c.value === value)) {
      found.unshift({ source: 'muxed', value });
    }
  }
  return found;
}
