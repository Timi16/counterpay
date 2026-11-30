import type { Mail } from './mailer.js';

export const CODE_MINUTES = 10;

export type CodePurpose = 'email-verification' | 'forget-password';

const WORDS: Record<CodePurpose, { subject: string; title: string; line: string; ignore: string }> = {
  'email-verification': {
    subject: 'is your CounterPay code',
    title: 'Confirm your email',
    line: 'Enter this code to finish creating your account.',
    ignore: 'If you did not create a CounterPay account, ignore this email. Nobody can use the account without this code.',
  },
  'forget-password': {
    subject: 'is your CounterPay reset code',
    title: 'Reset your password',
    line: 'Enter this code to choose a new password.',
    ignore: 'If you did not ask for this, ignore this email. Your password stays the same.',
  },
};

/** The code is digits only, so nothing a person typed reaches the HTML. */
export function codeMail(to: string, code: string, purpose: CodePurpose): Mail {
  if (!/^\d{6}$/.test(code)) throw new Error('A code must be six digits.');
  const w = WORDS[purpose];
  const cells = [...code]
    .map((digit) => `<td style="width:44px;height:56px;border-radius:8px;background:#F1F2F7;color:#161B48;font:600 28px/56px 'Helvetica Neue',Arial,sans-serif;text-align:center">${digit}</td>`)
    .join('<td style="width:8px"></td>');
  return {
    to,
    subject: `${code} ${w.subject}`,
    text: `${w.title}\n\n${w.line}\n\n${code}\n\nIt works for ${CODE_MINUTES} minutes. Never share it. CounterPay will not ask you for it.\n\n${w.ignore}\n`,
    html: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${w.title}</title></head>
<body style="margin:0;padding:0;background:#F1F2F7">
<div style="display:none;max-height:0;overflow:hidden">${w.line} It works for ${CODE_MINUTES} minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F2F7"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#FFFFFF;border-radius:14px">
<tr><td style="height:6px;border-radius:14px 14px 0 0;background:#F0622D;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 34px 34px;font-family:'Helvetica Neue',Arial,sans-serif;color:#161B48">
<p style="margin:0 0 26px;font-size:18px;font-weight:700;letter-spacing:-.02em"><span style="color:#F0622D">&#9632;</span> CounterPay</p>
<h1 style="margin:0;font-size:26px;line-height:1.15;font-weight:600;letter-spacing:-.02em">${w.title}</h1>
<p style="margin:10px 0 24px;font-size:16px;line-height:1.5;color:#4C5375">${w.line}</p>
<table role="presentation" cellpadding="0" cellspacing="0" aria-label="${code}"><tr>${cells}</tr></table>
<p style="margin:24px 0 0;font-size:14px;line-height:1.55;color:#5A6180">It works for ${CODE_MINUTES} minutes. Never share it. CounterPay will not ask you for it.</p>
<p style="margin:18px 0 0;padding-top:18px;border-top:1px solid #E4E7F0;font-size:13px;line-height:1.5;color:#5A6180">${w.ignore}</p>
</td></tr></table>
</td></tr></table>
</body></html>`,
  };
}
