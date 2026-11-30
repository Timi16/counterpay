/** GAC3I…OZZG */
export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 5)}…${address.slice(-4)}` : address;
}

/** 26cda0d6… */
export function shortHash(hash: string): string {
  return `${hash.slice(0, 8)}…`;
}

export function time(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(new Date(iso));
}

export function day(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone, day: 'numeric', month: 'short', year: 'numeric',
  }).format(new Date(iso));
}

/** Only the time if it happened today, otherwise the day as well. */
export function when(iso: string, timeZone: string, now = new Date()): string {
  return day(iso, timeZone) === day(now.toISOString(), timeZone)
    ? time(iso, timeZone)
    : `${day(iso, timeZone)}, ${time(iso, timeZone).slice(0, 5)}`;
}

/** YYYY-MM-DD in a timezone, moved by whole days. */
export function isoDay(timeZone: string, offset = 0, now = new Date()): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

/** 14 min 56 s */
export function countdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
}

/** Money is compared as integer units of 0.0000001, never as a float. */
export function units(amount: string): bigint {
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole || '0') * 10_000_000n + BigInt(fraction.padEnd(7, '0'));
}

/** Keypad input: digits and one dot, at most 2 decimals. */
export function pressKey(current: string, key: string): string {
  if (key === 'back') return current.slice(0, -1);
  if (key === '.') return current.includes('.') ? current : `${current || '0'}.`;
  const [whole = '', fraction] = current.split('.');
  if (fraction !== undefined) return fraction.length < 2 ? current + key : current;
  if (whole.length >= 7) return current;
  return current === '0' ? key : current + key;
}

/** The amount a keypad entry stands for, or null when it is not payable. */
export function payable(input: string): string | null {
  if (!/^\d+(\.\d{0,2})?$/.test(input)) return null;
  const [whole = '0', fraction = ''] = input.split('.');
  const amount = `${BigInt(whole)}.${fraction.padEnd(2, '0')}`;
  return units(amount) > 0n ? amount : null;
}
