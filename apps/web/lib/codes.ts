/** Seconds between codes. The server enforces the same wait. */
export const RESEND_SECONDS = 60;

/** Keeps digits only, so "042 917" and "Your code: 042917" both work. */
export function digits(text: string): string {
  return text.replace(/\D/g, '').slice(0, 6);
}

/** What went wrong with a code, and what to do. */
export function codeProblem(code: string, fallback: string): string {
  switch (code) {
    case 'INVALID_OTP':
      return 'That code is not right. Check the newest email.';
    case 'OTP_EXPIRED':
      return 'That code has expired. Send a new one.';
    case 'TOO_MANY_ATTEMPTS':
      return 'Too many tries. Send a new code.';
    default:
      return fallback;
  }
}
