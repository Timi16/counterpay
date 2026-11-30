import { Transform } from 'class-transformer';
import { registerDecorator, type ValidationOptions } from 'class-validator';
import { StrKey } from '@stellar/stellar-sdk';

/** Trims text and turns empty text into undefined. */
export const Trimmed = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  );

function rule(name: string, message: string, test: (value: unknown) => boolean) {
  return (options?: ValidationOptions) => (target: object, propertyName: string) =>
    registerDecorator({
      name,
      target: target.constructor,
      propertyName,
      options: { message, ...options },
      validator: { validate: test },
    });
}

/** A `G...` account. Muxed and contract addresses cannot receive sales. */
export const IsStellarAccount = rule(
  'isStellarAccount',
  'Enter a Stellar account address that starts with G.',
  (value) => typeof value === 'string' && StrKey.isValidEd25519PublicKey(value),
);

export const IsTimezone = rule('isTimezone', 'Choose a valid timezone.', (value) => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_+\-/]+$/.test(value) || /^[+-]/.test(value)) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
});

export const IsDay = rule('isDay', 'Use a date such as 2026-12-01.', (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
});
