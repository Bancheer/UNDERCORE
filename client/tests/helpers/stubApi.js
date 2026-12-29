import { vi } from 'vitest';

const PREFERENCES = { theme: 'dark', timezone: 'UTC', defaultDateRange: 'last30' };

export const ADMIN = {
  id: 1,
  fullName: 'Alex Morgan',
  email: 'demo@undercore.example',
  role: 'admin',
  preferences: PREFERENCES,
};
export const BUYER = {
  id: 2,
  fullName: 'Nina Kovac',
  email: 'nina@undercore.example',
  role: 'media_buyer',
  preferences: PREFERENCES,
};

export const ok = (data, meta) => ({ status: 200, body: { success: true, data, meta } });
export const fail = (status, code, message = 'Failed', details) => ({
  status,
  body: { success: false, error: { code, message, details } },
});
export const NO_CONTENT = { status: 204 };
export const NO_SESSION = fail(401, 'UNAUTHENTICATED');

export const METRICS = {
  impressions: 1000,
  clicks: 100,
  conversions: 10,
  spend: '50.00',
  revenue: '80.00',
  profit: '30.00',
  roi: 60,
  roas: 1.6,
  conversionRate: 10,
  ctr: 10,
  cpa: '5.00',
  cpc: '0.50',
};

export const CAMPAIGN = {
  id: 433,
  name: 'Solar Quote / DE',
  status: 'active',
  trafficSource: { id: 3, name: 'Google Ads' },
  assignedUser: { id: 2, name: 'Nina Kovac' },
  countryCode: 'DE',
  vertical: 'Home services',
  dailyBudget: '150.00',
  createdAt: '2026-01-15T00:00:00.000Z',
  ...METRICS,
};

const DAY = { date: '2026-01-15', ...METRICS };
const CHANGES = { spendChange: null, revenueChange: null, profitChange: null };
const page = (rows, meta) =>
  ok(rows, { page: 1, limit: 20, total: rows.length, ...meta });

/** Answers for every page, as short as the pages allow. */
const DEFAULT_ANSWERS = {
  'GET /health': ok({ version: '0.1.0', uptimeSeconds: 7509 }),
  'GET /ready': ok({ status: 'ready' }),
  'GET /auth/me': ok(ADMIN),
  'GET /auth/demo': ok({ isAvailable: false }),
  'GET /campaigns': page([CAMPAIGN], { statusCounts: { all: 1, active: 1 } }),
  'GET /campaigns/433': ok(CAMPAIGN),
  'GET /campaigns/433/statistics': ok([{ ...DAY, id: 1, dataSource: 'manual' }]),
  'GET /campaigns/433/notes': ok([]),
  'GET /campaigns/options': ok({
    sources: [
      { id: 3, name: 'Google Ads', isArchived: false },
      { id: 4, name: 'Old Ads', isArchived: true },
    ],
    buyers: [{ id: 2, name: 'Nina Kovac', isActive: true }],
  }),
  'GET /dashboard/summary': ok({
    current: METRICS,
    previousRange: { from: '2026-01-01', to: '2026-01-14' },
    changes: null,
    activeCampaigns: 1,
  }),
  'GET /dashboard/chart': ok([DAY]),
  'GET /dashboard/sources': ok([
    { id: 3, name: 'Google Ads', spendShare: 100, ...METRICS },
  ]),
  'GET /dashboard/trend': ok({
    previousRange: null,
    days: [{ date: DAY.date, current: DAY, previous: null }],
  }),
  'GET /reports': ({ query }) => {
    const name = query.groupBy === 'month' ? '2026-01' : 'Google Ads';
    const id = query.groupBy === 'month' ? '2026-01-01' : 3;
    const row = { campaigns: 1, ...METRICS, ...CHANGES };
    return ok({
      groupBy: query.groupBy,
      previousRange: null,
      rows: [{ id, name, ...row }],
      totals: row,
    });
  },
  'GET /traffic-sources': ok([
    { id: 3, name: 'Google Ads', status: 'active', campaigns: 1, ...METRICS },
  ]),
  'GET /users': ok([{ ...BUYER, isActive: true, lastLoginAt: null, ...METRICS }]),
  'GET /users/2': ok({ ...BUYER, isActive: true, lastLoginAt: null }),
  'GET /integrations': ok([]),
  'GET /sync-status': ok({ lastSuccessAt: '2026-01-15T10:00:00.000Z' }),
  'GET /notifications': page([], { unread: 0 }),
  'GET /activity-logs': page([]),
  'PATCH /settings/preferences': ({ body }) => ok({ ...PREFERENCES, ...body }),
  'GET /settings': ok({
    alerts: {
      negativeProfit: true,
      budgetExceeded: true,
      lowRoi: true,
      syncResult: true,
      minRoi: 10,
    },
  }),
};

/**
 * Replaces fetch() with a function that answers without any network.
 *
 * answers: { 'POST /auth/login': answer }, added to the default ones. An answer is the
 * result of ok() or fail(), an Error, or a function ({ query, body }) => answer.
 * Returns { all, requests }: change "all" to answer differently later, read "requests"
 * to see what was sent.
 */
export function stubApi(answers = {}) {
  const all = { ...DEFAULT_ANSWERS, ...answers };
  const requests = [];

  async function fakeFetch(address, { method, body: text }) {
    const url = new URL(address, 'http://localhost');
    const path = url.pathname.replace('/api/v1', '');
    const request = {
      name: `${method} ${path}`,
      query: Object.fromEntries(url.searchParams),
      body: text && JSON.parse(text),
    };
    requests.push(request);

    const known = all[request.name];
    if (!known) throw new Error(`No answer for ${request.name}`);
    const answer = await (typeof known === 'function' ? known(request) : known);
    if (answer instanceof Error) throw answer;
    return answer.body
      ? Response.json(answer.body, { status: answer.status })
      : new Response(null, { status: answer.status });
  }

  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  return { all, requests };
}
