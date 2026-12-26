import { beforeEach, describe, expect, it } from 'vitest';
import * as api from '../src/mocks/demoApi.js';
import { resetDemoData } from '../src/mocks/demoStore.js';
import { getPresetRange } from '../src/utils/dates.js';

const range = getPresetRange('last30');
const sumCents = (rows, key) =>
  rows.reduce((total, row) => total + Math.round(Number(row[key]) * 100), 0);

beforeEach(() => resetDemoData());

describe('demo API', () => {
  it('gives the same totals in the indicators, chart, sources and table', async () => {
    const { current } = await api.getDashboardSummary(range);
    const days = await api.getDashboardChart(range);
    const sources = await api.getSourceDistribution(range);
    const { data: campaigns } = await api.listCampaigns({ ...range, limit: null });

    for (const key of ['spend', 'revenue', 'profit']) {
      const expected = sumCents([current], key);
      expect(sumCents(days, key)).toBe(expected);
      expect(sumCents(sources, key)).toBe(expected);
      expect(sumCents(campaigns, key)).toBe(expected);
    }
  });

  it('is reproducible', async () => {
    const first = await api.listCampaigns({ ...range, limit: null });
    resetDemoData();
    expect(await api.listCampaigns({ ...range, limit: null })).toEqual(first);
  });

  it('sorts by number and keeps undefined values at the end', async () => {
    for (const order of ['asc', 'desc']) {
      const { data } = await api.listCampaigns({
        ...range,
        sort: 'roi',
        order,
        limit: null,
      });
      const values = data.map((row) => row.roi);
      const defined = values.filter((value) => value !== null);

      expect(values.slice(0, defined.length)).toEqual(defined);
      expect(defined).toEqual(
        defined.toSorted((a, b) => (order === 'asc' ? a - b : b - a)),
      );
    }
  });

  it('filters, and moves a page that is too far to the last one', async () => {
    const { data, meta } = await api.listCampaigns({
      ...range,
      status: 'paused',
      page: 99,
    });

    expect(meta.page).toBe(1);
    expect(data).toHaveLength(meta.total);
    expect(data.every((row) => row.status === 'paused')).toBe(true);
    expect(meta.statusCounts.all).toBe(50);
  });

  it('does not compare with days that have no history', async () => {
    const today = getPresetRange('today').to;
    const { changes } = await api.getDashboardSummary({
      from: getPresetRange('last30').from,
      to: today,
    });
    expect(changes).not.toBeNull();

    const long = new Date(Date.parse(today) - 60 * 86_400_000).toISOString().slice(0, 10);
    expect((await api.getDashboardSummary({ from: long, to: today })).changes).toBeNull();
  });
});
