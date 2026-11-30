import { codeProblem, digits } from '../lib/codes';
import { describe, expect, it } from 'vitest';
import { countdown, isoDay, payable, pressKey, shortAddress, units, when } from '../lib/format';

const type = (keys: string) => [...keys].reduce((s, k) => pressKey(s, k === '<' ? 'back' : k), '');

describe('keypad', () => {
  it.each([
    ['5', '5.00'], ['5.', '5.00'], ['12.5', '12.50'], ['0.05', '0.05'], ['007', '7.00'], ['1.239', '1.23'], ['1..5', '1.50'], ['.5', '0.50'], ['12<3', '13.00'],
  ])('%s becomes %s', (keys, amount) => expect(payable(type(keys))).toBe(amount));
  it.each(['', '0', '0.00', '.', '<'])('%j is not payable', (keys) => expect(payable(type(keys))).toBeNull());
  it('stops at seven whole digits', () => expect(type('123456789')).toBe('1234567'));
});

describe('format', () => {
  it('compares money exactly', () => {
    expect(units('3.9999999') < units('4.00')).toBe(true);
    expect(units('0.0000001')).toBe(1n);
  });
  it('moves days across a month end in the right timezone', () => {
    const now = new Date('2026-11-30T23:30:00Z');
    expect(isoDay('UTC', 0, now)).toBe('2026-11-30');
    expect(isoDay('Africa/Lagos', 0, now)).toBe('2026-12-01');
    expect(isoDay('Africa/Lagos', -1, now)).toBe('2026-11-30');
  });
  it('shows the day only when it is not today', () => {
    const now = new Date('2026-11-29T20:00:00Z');
    expect(when('2026-11-29T19:29:30Z', 'UTC', now)).toBe('19:29:30');
    expect(when('2026-11-28T19:29:30Z', 'UTC', now)).toBe('28 Nov 2026, 19:29');
  });
  it('counts down and never goes negative', () => {
    expect(countdown(896_000)).toBe('14 min 56 s');
    expect(countdown(-5)).toBe('0 s');
  });
  it('shortens addresses', () => expect(shortAddress('GAC3I7WPJF7P7UFFPNDKHGARLE4X7LJZ4YLZIEYUGKJ4JOKWYATAOZZG')).toBe('GAC3I…OZZG'));
});

describe('codes', () => {
  it('keeps the digits from anything pasted', () => {
    expect(digits('042 917')).toBe('042917');
    expect(digits('Your code: 042-917.')).toBe('042917');
    expect(digits('0429171234')).toBe('042917');
    expect(digits('abc')).toBe('');
  });
  it('says what to do', () => {
    expect(codeProblem('OTP_EXPIRED', 'x')).toContain('Send a new one');
    expect(codeProblem('unknown', 'Fallback')).toBe('Fallback');
  });
});
