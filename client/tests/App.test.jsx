import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SystemStatusPage } from '../src/pages/SystemStatusPage.jsx';
import {
  click,
  findHeading,
  openApp,
  renderWithProviders,
  type,
  WAIT,
} from './helpers/render.jsx';
import { ADMIN, CAMPAIGN, fail, ok, stubApi } from './helpers/stubApi.js';

const DATABASE_DOWN = fail(503, 'DATABASE_UNAVAILABLE', 'The database is not available');
const OFFLINE = new TypeError('Failed to fetch');

describe('System status page', () => {
  it('shows the loading state first and then the result', async () => {
    stubApi();

    renderWithProviders(<SystemStatusPage />);

    expect(screen.getAllByText('Checking')).toHaveLength(2);
    expect(await screen.findAllByText('Online')).toHaveLength(2);
    expect(screen.getByText('02:05:09')).toBeInTheDocument();
    expect(screen.getByText('0.1.0')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('separates a database failure from an API failure', async () => {
    stubApi({ 'GET /ready': DATABASE_DOWN });

    renderWithProviders(<SystemStatusPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('PostgreSQL');
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
  });

  it('reports the database as unknown when the API is unreachable', async () => {
    stubApi({ 'GET /health': OFFLINE, 'GET /ready': OFFLINE });

    renderWithProviders(<SystemStatusPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('API is not responding');
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });

  it('requests the status again after a click', async () => {
    const { requests } = stubApi();
    renderWithProviders(<SystemStatusPage />);
    await screen.findAllByText('Online');

    click('Check again');
    await screen.findAllByText('Online');

    expect(requests).toHaveLength(4);
  });
});

describe('Application frame', () => {
  const getTheme = () => document.documentElement.dataset.theme;

  it('switches the theme at once and saves it on the server', async () => {
    const { requests } = stubApi();
    openApp('/system');
    await screen.findAllByText('Online');
    click('Light theme');

    expect(getTheme()).toBe('light');
    expect(requests.at(-1)).toMatchObject({
      name: 'PATCH /settings/preferences',
      body: { theme: 'light' },
    });
    // For the login page next time, before the server says who is there
    expect(localStorage.getItem('undercore.theme')).toBe('light');
  });

  it('returns the old theme when the server did not save it', async () => {
    stubApi({ 'PATCH /settings/preferences': DATABASE_DOWN });
    openApp('/system');
    await screen.findAllByText('Online');
    click('Light theme');

    expect(await screen.findByText(/database is not available/)).toBeInTheDocument();
    expect(getTheme()).toBe('dark');
  });

  it('applies the preferences of the account', async () => {
    const preferences = {
      theme: 'light',
      timezone: 'America/New_York',
      defaultDateRange: 'last7',
    };
    const { requests } = stubApi({ 'GET /auth/me': ok({ ...ADMIN, preferences }) });
    openApp('/');
    await findHeading('Overview');

    expect(getTheme()).toBe('light');
    // 10:00 UTC in winter
    expect(await screen.findByText('Jan 15, 05:00 EST')).toBeInTheDocument();
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
    expect(requests.some(({ name }) => name === 'GET /activity-logs')).toBe(true);
  });

  it('shows the not found page for an unknown address', async () => {
    stubApi();
    openApp('/missing');
    expect(await findHeading('Page not found')).toBeInTheDocument();
  });

  it.each([
    ['/', 'Overview'],
    ['/campaigns/433', CAMPAIGN.name],
    ['/analytics', 'Analytics'],
    ['/reports', 'Reports'],
    ['/traffic-sources', 'Traffic Sources'],
    ['/integrations', 'Integrations'],
    ['/team', 'Team'],
    ['/team/2', 'Nina Kovac'],
    ['/notifications', 'Notifications'],
    ['/activity-logs', 'Activity Logs'],
    ['/settings', 'Settings'],
  ])('opens %s without a failed panel', async (path, title) => {
    stubApi();
    openApp(path);

    expect(await findHeading(title)).toBeInTheDocument();
    expect(await screen.findByText('Online')).toBeInTheDocument();
    expect(screen.queryByText('Data was not loaded')).not.toBeInTheDocument();
  });

  it('explains that a campaign does not exist', async () => {
    const missing = fail(404, 'NOT_FOUND', 'Campaign was not found');
    stubApi({
      'GET /campaigns/1': missing,
      'GET /campaigns/1/statistics': missing,
      'GET /campaigns/1/notes': missing,
    });
    openApp('/campaigns/1');

    expect(
      await screen.findByText('This campaign does not exist', undefined, WAIT),
    ).toBeInTheDocument();
  });
});

describe('Overview', () => {
  it('shows the numbers of the server without changing them', async () => {
    stubApi();
    openApp('/');
    await findHeading('Overview');

    const [spend] = await screen.findAllByText('$50.00', undefined, WAIT);
    expect(spend).toBeInTheDocument();
    expect(screen.getAllByText('+60.00%').length).toBeGreaterThan(0);
    expect(screen.getByText(/has no full history/)).toBeInTheDocument();
  });

  it('shows a failure of one panel and keeps the others', async () => {
    stubApi({ 'GET /dashboard/chart': DATABASE_DOWN });
    openApp('/');

    const alerts = await screen.findAllByRole('alert', undefined, WAIT);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent('The database is not available');
    expect((await screen.findAllByText('Google Ads')).length).toBeGreaterThan(0);
  });

  it('loads everything again after Refresh', async () => {
    const { requests } = stubApi();
    openApp('/');
    await screen.findAllByText('$50.00', undefined, WAIT);
    const count = () =>
      requests.filter((request) => request.name === 'GET /dashboard/summary').length;
    const before = count();

    click('Refresh data');
    expect(count()).toBe(before + 1);
    await screen.findByText('Online');
  });
});

describe('Reports', () => {
  it('changes the grouping without mixing old and new rows', async () => {
    const { requests } = stubApi();
    openApp('/reports');
    await screen.findByRole('rowheader', { name: 'Google Ads' }, WAIT);

    fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'month' } });

    expect(screen.queryByRole('rowheader', { name: 'Google Ads' })).toBeNull();
    expect(await screen.findByRole('rowheader', { name: '2026-01' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Total' })).toBeInTheDocument();
    // Periods are sorted by their date and start from the newest
    expect(requests.at(-1).query).toMatchObject({ sort: 'id', order: 'desc' });
  });
});

describe('Team member', () => {
  it('asks the dashboard only for campaigns of this person', async () => {
    const { requests } = stubApi();
    openApp('/team/2');
    await findHeading('Nina Kovac');
    await screen.findByText(CAMPAIGN.name);

    const names = ['GET /dashboard/summary', 'GET /campaigns', 'GET /activity-logs'];
    for (const name of names) {
      expect(requests.find((item) => item.name === name).query.userId).toBe('2');
    }
  });

  it('explains that a user does not exist', async () => {
    stubApi({ 'GET /users/9': fail(404, 'NOT_FOUND', 'User was not found') });
    openApp('/team/9');
    expect(await screen.findByText('This user does not exist')).toBeInTheDocument();
  });
});

describe('Activity Logs', () => {
  it('does not send a year that is still being typed', async () => {
    const { requests } = stubApi();
    openApp('/activity-logs');
    await findHeading('Activity Logs');
    const readLastDay = () =>
      requests.findLast(({ name }) => name === 'GET /activity-logs').query.from;

    type('From / UTC', '0202-01-05');
    expect(readLastDay()).toBeFalsy();
    type('From / UTC', '2026-01-05');
    await waitFor(() => expect(readLastDay()).toBe('2026-01-05'));
  });
});
