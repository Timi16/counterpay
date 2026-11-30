/** Crockford base32: no I, L, O or U, so codes survive being read aloud. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const SALE_CODE = /^CP-[0-9A-HJKMNP-TV-Z]{6}$/;

/** Builds a code such as CP-7F3K2Q from 6 random bytes. */
export function saleCodeFromBytes(bytes: Uint8Array): string {
  if (bytes.length !== 6) throw new Error('A sale code needs exactly 6 bytes.');
  return `CP-${Array.from(bytes, (b) => ALPHABET[b & 31]).join('')}`;
}
