import { describe, expect, it } from 'vitest';
import { compareMetrics } from '../../src/services/compareMetrics.js';
import { countDays, getDefaultRange, getPreviousRange } from '../../src/utils/dates.js';

const METRICS = {
  spend: '100.00',
  revenue: '100.00',
  profit: '0.00',
  clicks: 10,
  conversions: 0,
  cpa: null,
  cpc: '10.00',
  roi: 0,
  conversionRate: 0,
};

describe('compareMetrics', () => {
  it('returns percentages for amounts and points for percentages', () => {
    const changes = compareMetrics(
      { ...METRICS, spend: '150.00', roi: 25 },
      { ...METRICS, roi: 20 },
    );
    expect(changes).toMatchObject({ spend: 50, revenue: 0, roi: 5 });
  });

  it('shows a smaller loss as growth', () => {
    const changes = compareMetrics(
      { ...METRICS, profit: '-50.00' },
      { ...METRICS, profit: '-100.00' },
    );
    expect(changes.profit).toBe(50);
  });

  it('returns null when there is nothing to compare with', () => {
    const changes = compareMetrics({ ...METRICS, conversions: 5, cpa: '20.00' }, METRICS);
    expect(changes).toMatchObject({ conversions: null, cpa: null, profit: null });
  });
});

describe('dates', () => {
  it('counts both ends of a range', () => {
    expect(countDays({ from: '2026-01-15', to: '2026-01-15' })).toBe(1);
  });

  it('finds the previous period across a month', () => {
    expect(getPreviousRange({ from: '2026-03-01', to: '2026-03-07' })).toEqual({
      from: '2026-02-22',
      to: '2026-02-28',
    });
  });

  it('uses the last 30 full days by default', () => {
    const range = getDefaultRange('2026-01-31');
    expect(range).toEqual({ from: '2026-01-01', to: '2026-01-30' });
    expect(countDays(range)).toBe(30);
  });
});
