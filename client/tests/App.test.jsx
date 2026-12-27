import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SystemStatusPage } from '../src/pages/SystemStatusPage.jsx';
import {
  click,
  findHeading,
  openApp,
  renderWithProviders,
  WAIT,
} from './helpers/render.jsx';
import { CAMPAIGN, fail, stubApi } from './helpers/stubApi.js';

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
  it('switches the theme and remembers it', async () => {
    stubApi();
    openApp('/system');
    await screen.findAllByText('Online');
    click('Light theme');

    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('undercore.theme')).toBe('light');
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
