import { beforeEach, describe, expect, it } from 'vitest';
import * as admin from '../src/mocks/demoAdminApi.js';
import * as api from '../src/mocks/demoApi.js';
import * as details from '../src/mocks/demoDetailsApi.js';
import { getReport, getTrend } from '../src/mocks/demoReportApi.js';
import { resetDemoData } from '../src/mocks/demoStore.js';
import { addDays, getPresetRange, getToday } from '../src/utils/dates.js';

const range = getPresetRange('last30');
const sumCents = (rows, key) =>
  rows.reduce((total, row) => total + Math.round(Number(row[key]) * 100), 0);

beforeEach(() => resetDemoData());

describe('reports', () => {
  it.each([
    'campaign',
    'source',
    'country',
    'vertical',
    'buyer',
    'day',
    'week',
    'month',
    'weekday',
  ])('adds up to the dashboard totals when grouped by %s', async (groupBy) => {
    const { current } = await api.getDashboardSummary(range);
    const { rows, totals } = await getReport({ ...range, groupBy });

    for (const key of ['spend', 'revenue', 'profit']) {
      expect(totals[key]).toBe(current[key]);
      expect(sumCents(rows, key)).toBe(sumCents([current], key));
    }
    expect(totals.roi).toBe(current.roi);
  });

  it('starts a week on Monday', async () => {
    const weekdays = await getReport({
      ...range,
      groupBy: 'weekday',
      sort: 'id',
      order: 'asc',
    });
    const weeks = await getReport({ ...range, groupBy: 'week' });

    expect(weekdays.rows.map((row) => row.name).join(' ')).toBe(
      'Mon Tue Wed Thu Fri Sat Sun',
    );
    expect(weeks.rows.every((row) => new Date(row.id).getUTCDay() === 1)).toBe(true);
  });

  it('has no previous period outside the history', async () => {
    const trend = await getTrend(getPresetRange('last30'));
    const today = getToday();
    const longTrend = await getTrend({ from: addDays(today, -80), to: today });

    expect(trend.days).toHaveLength(30);
    expect(trend.days[0].previous).not.toBeNull();
    expect(longTrend.previousRange).toBeNull();
    expect(longTrend.days.every((day) => day.previous === null)).toBe(true);
  });
});

describe('manual statistics', () => {
  const input = {
    impressions: '1000',
    clicks: '100',
    conversions: '10',
    spend: '50.25',
    revenue: '80.10',
  };

  it('replaces an imported day once and can be edited afterwards', async () => {
    const date = range.to;
    const query = { id: 467, from: date, to: date };

    await details.addStatistics(467, { ...input, date });
    const [added, ...others] = await details.getCampaignStatistics(query);
    expect(others).toHaveLength(0);
    expect(added).toMatchObject({
      dataSource: 'manual',
      spend: '50.25',
      profit: '29.85',
    });

    await expect(details.addStatistics(467, { ...input, date })).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    await details.updateStatistics(added.id, { ...input, revenue: '50.25' });
    const [edited] = await details.getCampaignStatistics(query);
    expect(edited.profit).toBe('0.00');
  });

  it('does not change imported days or accept a future day', async () => {
    const [imported] = await details.getCampaignStatistics({ id: 467, ...range });

    await expect(details.updateStatistics(imported.id, input)).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await expect(
      details.addStatistics(467, { ...input, date: addDays(getToday(), 1) }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});

describe('management', () => {
  it('does not accept a used source name or email', async () => {
    await expect(admin.saveSource(undefined, { name: ' tiktok ads ' })).rejects.toThrow(
      'already exists',
    );
    await expect(
      admin.saveUser(undefined, {
        fullName: 'Copy',
        email: 'NINA@undercore.example',
        role: 'media_buyer',
      }),
    ).rejects.toThrow('already exists');
  });

  it('keeps the current administrator', async () => {
    await expect(admin.setUserActive(1, false)).rejects.toThrow('your own account');
    await expect(
      admin.saveUser(1, {
        fullName: 'Alex',
        email: 'demo@undercore.example',
        role: 'media_buyer',
      }),
    ).rejects.toThrow('your own administrator role');
  });

  it('moves campaigns to another buyer and writes it to the journal', async () => {
    const [campaign] = (await admin.listAssignments()).filter(
      (item) => item.userId !== 2,
    );

    await admin.assignCampaigns(2, [campaign.id]);

    const after = await admin.listAssignments();
    expect(after.find((item) => item.id === campaign.id).userId).toBe(2);
    const { data } = await admin.listActivity({ page: 1, limit: 1 });
    expect(data[0]).toMatchObject({ entityType: 'user', details: 'Campaigns: 1' });
  });

  it('synchronizes only a connected integration', async () => {
    const [mock, binom] = await admin.listIntegrations();

    await admin.syncIntegration(mock.id);
    await expect(admin.syncIntegration(binom.id)).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
    });
    const [updated] = await admin.listIntegrations();
    expect(updated.logs).toHaveLength(mock.logs.length + 1);
  });
});

describe('notifications', () => {
  it('counts unread ones and follows the rules from Settings', async () => {
    const { data, meta } = await admin.listNotifications({ limit: 100 });
    expect(meta.unread).toBe(data.filter((item) => !item.isRead).length);

    await admin.markNotificationRead(data[0].id);
    expect((await admin.listNotifications({ limit: 1 })).meta.unread).toBe(
      meta.unread - 1,
    );
    await admin.markAllNotificationsRead();
    expect((await admin.listNotifications({ state: 'unread', limit: 1 })).data).toEqual(
      [],
    );

    const { alerts } = await admin.getSettings();
    await admin.saveAlerts({ ...alerts, negativeProfit: false });
    const result = await admin.listNotifications({ type: 'negativeProfit', limit: 100 });
    expect(result.data).toEqual([]);
  });
});
