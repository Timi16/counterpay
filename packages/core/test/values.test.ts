import { describe, expect, it } from 'vitest';
import {
  MAX_REFERENCE,
  csvCell,
  formatUnits,
  parseAmount,
  parseReference,
  referenceCandidates,
  referenceFromBytes,
  saleCodeFromBytes,
  SALE_CODE,
  toCsv,
} from '../src/index.js';

describe('money', () => {
  it.each([
    ['1', 10_000_000n],
    ['0.0000001', 1n],
    ['12.50', 125_000_000n],
    ['922337203685.4775807', 9_223_372_036_854_775_807n],
  ])('parses %s', (text, units) => expect(parseAmount(text)).toBe(units));

  it.each(['', '0', '0.00', '-1', '+1', '1e3', '1,000', '01', '.5', '5.', ' 1', '1.00000001', 'NaN', '922337203685.4775808'])(
    'rejects %j',
    (text) => expect(() => parseAmount(text)).toThrow(),
  );

  it('formats without rounding', () => {
    expect(formatUnits(125_000_000n)).toBe('12.50');
    expect(formatUnits(1n)).toBe('0.0000001');
    expect(formatUnits(-15_000_000n)).toBe('-1.50');
    expect(parseAmount(formatUnits(9_223_372_036_854_775_807n))).toBe(9_223_372_036_854_775_807n);
  });
});

describe('references', () => {
  it('always fits 63 bits and is never zero', () => {
    expect(referenceFromBytes(new Uint8Array(8).fill(255))).toBe(MAX_REFERENCE);
    expect(referenceFromBytes(new Uint8Array(8))).toBe(1n);
    expect(referenceFromBytes(Uint8Array.of(128, 0, 0, 0, 0, 0, 0, 0))).toBe(1n);
  });

  it.each(['0', '007', '-1', '1.0', ' 42', '42 ', '9223372036854775808', 'INV-1', ''])(
    'does not read %j as a reference',
    (text) => expect(parseReference(text)).toBeNull(),
  );

  it('reads each accepted form', () => {
    const none = { type: 'none', value: null } as const;
    expect(referenceCandidates(42n, none)).toEqual([{ source: 'muxed', value: 42n }]);
    expect(referenceCandidates(42n, { type: 'id', value: '42' })).toEqual([
      { source: 'memo_id', value: 42n },
    ]);
    expect(referenceCandidates('42', { type: 'text', value: '42' })).toEqual([
      { source: 'memo_text', value: 42n },
    ]);
    expect(referenceCandidates(null, none)).toEqual([]);
    expect(referenceCandidates(null, { type: 'hash', value: '42' })).toEqual([]);
  });

  it('keeps both references when they differ', () => {
    expect(referenceCandidates(42n, { type: 'id', value: '43' })).toEqual([
      { source: 'muxed', value: 42n },
      { source: 'memo_id', value: 43n },
    ]);
  });
});

describe('sale codes', () => {
  it('matches the published format', () => {
    for (let i = 0; i < 256; i++) {
      expect(saleCodeFromBytes(new Uint8Array(6).fill(i))).toMatch(SALE_CODE);
    }
  });
});

describe('csv', () => {
  it('quotes and neutralises formulas', () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('-1.50')).toBe('-1.50');
    expect(csvCell('-cmd')).toBe("'-cmd");
    expect(csvCell(null)).toBe('');
    expect(toCsv(['a', 'b'], [['1', null]])).toBe('a,b\r\n1,\r\n');
  });
});
