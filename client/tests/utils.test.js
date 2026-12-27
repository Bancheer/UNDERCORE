import { describe, expect, it } from 'vitest';
import { formatActivityDetails } from '../src/utils/activity.js';
import { getRangeError, resolveDateRange } from '../src/utils/dateRange.js';
import { getPresetRange } from '../src/utils/dates.js';
import {
  formatDateRange,
  formatMoney,
  formatSignedMoney,
  formatSignedPercent,
} from '../src/utils/format.js';
import { sortRows } from '../src/utils/sortRows.js';

const TODAY = '2026-03-01';

describe('dates', () => {
  it('ends the last 7 days yesterday', () => {
    expect(getPresetRange('last7', TODAY)).toEqual({
      from: '2026-02-22',
      to: '2026-02-28',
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
      '366 days',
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

describe('sortRows', () => {
  const rows = [
    { name: 'b', spend: '9.00', roi: null },
    { name: 'a', spend: '10.00', roi: -5 },
    { name: 'c', spend: '0.50', roi: 5 },
  ];
  const getNames = (sort) =>
    sortRows(rows, sort)
      .map((row) => row.name)
      .join('');

  it('compares money as numbers and not as text', () => {
    expect(getNames({ key: 'spend', order: 'desc' })).toBe('abc');
    expect(getNames({ key: 'name', order: 'asc' })).toBe('abc');
  });

  it('keeps rows without a value at the end in both directions', () => {
    expect(getNames({ key: 'roi', order: 'asc' })).toBe('acb');
    expect(getNames({ key: 'roi', order: 'desc' })).toBe('cab');
  });
});

describe('formatActivityDetails', () => {
  it.each([
    [{}, ''],
    [{ fields: ['name', 'status'] }, 'Changed: name, status'],
    [{ status: 'paused' }, 'New status: paused'],
    [{ copyOf: 433 }, 'Copy of CMP-00433'],
    [{ assignedTo: 'Nina Kovac' }, 'New media buyer: Nina Kovac'],
  ])('%o', (details, text) => {
    expect(formatActivityDetails(details)).toBe(text);
  });
});
