'use client';

/**
 * Carries someone from sign-up to the code screen. The password stays in memory
 * only, so reloading asks for it again. The email is never put in the address.
 */
let password = '';

export interface Pending {
  email: string;
  password: string;
  next: string | null;
}

export function setPending(pending: Pending): void {
  password = pending.password;
  try {
    sessionStorage.setItem('counterpay:pending', JSON.stringify({ email: pending.email, next: pending.next }));
  } catch {
    // Storage can be blocked. The screen then asks for the email.
  }
}

export function getPending(): Pending {
  try {
    const saved = JSON.parse(sessionStorage.getItem('counterpay:pending') ?? '{}') as Partial<Pending>;
    return { email: saved.email ?? '', next: saved.next ?? null, password };
  } catch {
    return { email: '', next: null, password };
  }
}

export function clearPending(): void {
  password = '';
  try {
    sessionStorage.removeItem('counterpay:pending');
  } catch {
    // Nothing to clear.
  }
}
