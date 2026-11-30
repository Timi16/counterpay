/** USDC on Stellar has 7 decimals. All money is an integer number of units. */
export const UNITS_PER_USDC = 10_000_000n;

/** Largest amount a Stellar payment can carry (signed 64-bit). */
export const MAX_UNITS = 9_223_372_036_854_775_807n;

const AMOUNT = /^(0|[1-9]\d*)(?:\.(\d{1,7}))?$/;

export class InvalidAmountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAmountError';
  }
}

/** Parses "12.5" into units. Rejects signs, exponents, separators and zero. */
export function parseAmount(input: string): bigint {
  const match = AMOUNT.exec(input);
  if (!match) {
    throw new InvalidAmountError('Enter an amount such as 12.50, with at most 7 decimal places.');
  }
  const units = BigInt(match[1]!) * UNITS_PER_USDC + BigInt((match[2] ?? '').padEnd(7, '0'));
  if (units <= 0n) throw new InvalidAmountError('The amount must be greater than zero.');
  if (units > MAX_UNITS) throw new InvalidAmountError('The amount is too large.');
  return units;
}

/** Formats units for people and for Stellar. Keeps at least 2 decimals, never rounds. */
export function formatUnits(units: bigint): string {
  const sign = units < 0n ? '-' : '';
  const abs = units < 0n ? -units : units;
  const fraction = (abs % UNITS_PER_USDC).toString().padStart(7, '0').replace(/0+$/, '');
  return `${sign}${abs / UNITS_PER_USDC}.${fraction.padEnd(2, '0')}`;
}
