import { describe, expect, it } from 'vitest';
import { buildCsv } from '../src/utils/csv.js';
import { getRangeError, resolveDateRange } from '../src/utils/dateRange.js';
import { getPresetRange, getPreviousRange } from '../src/utils/dates.js';
import {
  formatDateRange,
  formatMoney,
  formatSignedMoney,
  formatSignedPercent,
} from '../src/utils/format.js';

const TODAY = '2026-03-01';

describe('dates', () => {
  it('ends the last 7 days yesterday', () => {
    expect(getPresetRange('last7', TODAY)).toEqual({
      from: '2026-02-22',
      to: '2026-02-28',
    });
  });

  it('finds the previous period of the same length', () => {
    expect(getPreviousRange({ from: '2026-02-22', to: '2026-02-28' })).toEqual({
      from: '2026-02-15',
      to: '2026-02-21',
    });
  });

  it('explains an incorrect custom range', () => {
    expect(getRangeError({ from: '2026-02-10', to: '2026-02-01' }, TODAY)).toMatch(
      'after',
    );
    expect(getRangeError({ from: '2026-02-10', to: '2026-03-02' }, TODAY)).toMatch(
      'future',
    );
    expect(getRangeError({ from: '2025-01-01', to: '2026-02-01' }, TODAY)).toMatch(
      '90 days',
    );
    expect(getRangeError({ from: '', to: '2026-02-01' }, TODAY)).toMatch('both');
    expect(getRangeError({ from: '2026-02-01', to: '2026-02-01' }, TODAY)).toBeNull();
  });

  it('ignores a broken range from the address', () => {
    const fallback = resolveDateRange({ range: 'last30' });
    expect(resolveDateRange({ range: 'custom', from: 'x', to: 'y' })).toEqual(fallback);
    expect(resolveDateRange({ range: 'forever' })).toEqual(fallback);
  });
});

describe('format', () => {
  it('shows signs for results and a dash for undefined values', () => {
    expect(formatMoney('12450.00')).toBe('$12,450.00');
    expect(formatSignedMoney('2840.00')).toBe('+$2,840.00');
    expect(formatSignedMoney('-840.00')).toBe('-$840.00');
    expect(formatSignedMoney('0.00')).toBe('$0.00');
    expect(formatSignedPercent(-12.4)).toBe('-12.40%');
    expect(formatSignedPercent(null)).toBe('—');
  });

  it('shortens a date range', () => {
    expect(formatDateRange({ from: '2026-02-01', to: '2026-02-05' })).toBe(
      'Feb 01 – Feb 05, 2026',
    );
    expect(formatDateRange({ from: TODAY, to: TODAY })).toBe('Mar 01, 2026');
  });
});

describe('buildCsv', () => {
  const columns = [{ label: 'Value', getValue: (row) => row }];

  it('escapes quotes and commas and disarms formulas, but keeps numbers', () => {
    const csv = buildCsv(columns, ['a, "b"', '=SUM(A1)', '-840.00', null]);
    expect(csv).toBe('Value\r\n"a, ""b"""\r\n\'=SUM(A1)\r\n-840.00\r\n');
  });
});
