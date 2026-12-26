import { describe, expect, it } from 'vitest';
import { createDemoData } from '../../database/seeds/demoData.js';

const NOW = new Date('2026-06-15T12:00:00.000Z');
const data = createDemoData(NOW);

function countBy(rows, field) {
  return Object.fromEntries(
    [...Map.groupBy(rows, (row) => row[field])].map(([key, group]) => [
      key,
      group.length,
    ]),
  );
}

describe('createDemoData', () => {
  it('returns the same data for the same moment', () => {
    expect(createDemoData(NOW)).toEqual(data);
  });

  it('keeps the history of past days when the seed runs a day later', () => {
    const nextDay = createDemoData(new Date('2026-06-16T12:00:00.000Z'));
    const pickRow = ({ statistics }) =>
      statistics.find((row) => row.campaign_id === 433 && row.date === '2026-06-01');

    expect(pickRow(data)).toBeDefined();
    expect(pickRow(nextDay)).toEqual(pickRow(data));
  });

  it('has the requested amount of data', () => {
    expect(countBy(data.users, 'role')).toEqual({ admin: 1, media_buyer: 5 });
    expect(data.trafficSources).toHaveLength(6);
    expect(countBy(data.campaigns, 'status')).toEqual({
      active: 33,
      paused: 8,
      archived: 5,
      draft: 4,
    });
    expect(new Set(data.campaigns.map((row) => row.country_code)).size).toBe(10);

    const dates = data.statistics.map((row) => row.date).sort();
    expect(new Set(dates).size).toBe(90);
    expect(dates.at(0)).toBe('2026-03-18');
    expect(dates.at(-1)).toBe('2026-06-15');
  });

  it('has both profitable and unprofitable campaigns', () => {
    const profits = [
      ...Map.groupBy(data.statistics, (row) => row.campaign_id).values(),
    ].map((rows) =>
      rows.reduce((sum, row) => sum + Number(row.revenue) - Number(row.spend), 0),
    );

    expect(profits.filter((profit) => profit > 0).length).toBeGreaterThan(10);
    expect(profits.filter((profit) => profit < 0).length).toBeGreaterThan(10);
  });

  it('keeps a realistic funnel: impressions > clicks > conversions', () => {
    const broken = data.statistics.filter(
      (row) => row.clicks >= row.impressions || row.conversions >= row.clicks,
    );
    expect(broken).toEqual([]);
  });
});
