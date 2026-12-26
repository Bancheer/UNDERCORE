import { describe, expect, it } from 'vitest';
import { calculateMetrics, compareMetrics, sumStatistics } from '../src/mocks/metrics.js';

const small = {
  impressions: 1000,
  clicks: 10,
  conversions: 1,
  spendCents: 1000,
  revenueCents: 3000,
};
const big = {
  impressions: 100_000,
  clicks: 1000,
  conversions: 50,
  spendCents: 1_000_000,
  revenueCents: 900_000,
};

describe('calculateMetrics', () => {
  it('applies the formulas', () => {
    expect(calculateMetrics(big)).toEqual({
      impressions: 100_000,
      clicks: 1000,
      conversions: 50,
      spend: '10000.00',
      revenue: '9000.00',
      profit: '-1000.00',
      roi: -10,
      conversionRate: 5,
      ctr: 1,
      cpa: '200.00',
      cpc: '10.00',
    });
  });

  it('returns null instead of dividing by zero', () => {
    const metrics = calculateMetrics(sumStatistics([]));

    expect(metrics).toMatchObject({ spend: '0.00', profit: '0.00' });
    for (const ratio of ['roi', 'conversionRate', 'ctr', 'cpa', 'cpc']) {
      expect(metrics[ratio]).toBeNull();
    }
  });

  it('calculates total ROI from sums, not from the average of ROIs', () => {
    // Separately: +200% and -10%, the average would be +95%.
    expect(calculateMetrics(sumStatistics([small, big])).roi).toBe(-9.79);
  });

  it('adds cents without floating-point errors', () => {
    const rows = [10, 20].map((spendCents) => ({ ...small, spendCents }));
    expect(calculateMetrics(sumStatistics(rows)).spend).toBe('0.30');
  });
});

describe('compareMetrics', () => {
  const base = calculateMetrics(big);

  it('treats a smaller loss as an improvement', () => {
    const changes = compareMetrics(
      { ...base, profit: '-50.00' },
      { ...base, profit: '-100.00' },
    );
    expect(changes.profit).toBe(50);
  });

  it('has no percentage when the previous value is zero', () => {
    expect(compareMetrics(base, { ...base, spend: '0.00' }).spend).toBeNull();
  });

  it('compares percentages in points', () => {
    expect(compareMetrics({ ...base, roi: 12.5 }, { ...base, roi: 10 }).roi).toBe(2.5);
  });
});
