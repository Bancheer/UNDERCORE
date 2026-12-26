import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.jsx';
import { AppProviders } from '../src/context/AppProviders.jsx';
import { SystemStatusPage } from '../src/pages/SystemStatusPage.jsx';

const HEALTH = {
  success: true,
  data: { status: 'ok', version: '0.1.0', uptimeSeconds: 7509 },
};
const READY = { success: true, data: { status: 'ready' } };
const DATABASE_DOWN = {
  success: false,
  error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is not available' },
};

/** Replaces fetch() with a function that answers by URL, without any network. */
function stubFetch(answers) {
  const fetchMock = vi.fn(async (url) => {
    const { body, status = 200 } = answers[url];
    return Response.json(body, { status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderWithProviders(page, path = '/') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
    </AppProviders>,
  );
}

describe('System status page', () => {
  it('shows the loading state first and then the result', async () => {
    stubFetch({ '/api/v1/health': { body: HEALTH }, '/api/v1/ready': { body: READY } });

    renderWithProviders(<SystemStatusPage />);

    expect(screen.getAllByText('Checking')).toHaveLength(2);
    expect(await screen.findAllByText('Online')).toHaveLength(2);
    expect(screen.getByText('02:05:09')).toBeInTheDocument();
    expect(screen.getByText('0.1.0')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('separates a database failure from an API failure', async () => {
    stubFetch({
      '/api/v1/health': { body: HEALTH },
      '/api/v1/ready': { body: DATABASE_DOWN, status: 503 },
    });

    renderWithProviders(<SystemStatusPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('PostgreSQL');
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
  });

  it('reports the database as unknown when the API is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    renderWithProviders(<SystemStatusPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('API is not responding');
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });

  it('requests the status again after a click', async () => {
    const fetchMock = stubFetch({
      '/api/v1/health': { body: HEALTH },
      '/api/v1/ready': { body: READY },
    });
    renderWithProviders(<SystemStatusPage />);
    await screen.findAllByText('Online');

    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await screen.findAllByText('Online');

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

describe('Application frame', () => {
  beforeEach(() => {
    stubFetch({ '/api/v1/health': { body: HEALTH }, '/api/v1/ready': { body: READY } });
  });

  it('switches the theme and remembers it', async () => {
    renderWithProviders(<App />, '/system');
    await screen.findAllByText('Online');

    fireEvent.click(screen.getByRole('button', { name: 'Light theme' }));

    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('undercore.theme')).toBe('light');
  });

  it('shows the not found page for an unknown address', async () => {
    renderWithProviders(<App />, '/missing');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    await screen.findByText('Online');
  });

  it.each([
    ['/campaigns/467', 'Coding Bootcamp / CA / Broad'],
    ['/analytics', 'Analytics'],
    ['/reports', 'Reports'],
    ['/traffic-sources', 'Traffic Sources'],
    ['/integrations', 'Integrations'],
    ['/team', 'Team'],
    ['/notifications', 'Notifications'],
    ['/activity-logs', 'Activity Logs'],
    ['/settings', 'Settings'],
  ])('opens %s', async (path, title) => {
    renderWithProviders(<App />, path);

    expect(
      await screen.findByRole('heading', { level: 1, name: title }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Online')).toBeInTheDocument();
  });

  it('changes the grouping of a report without mixing old and new rows', async () => {
    renderWithProviders(<App />, '/reports');
    await screen.findByRole('rowheader', { name: 'TikTok Ads' });

    fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'month' } });

    expect(
      screen.queryByText('TikTok Ads', { selector: 'th *' }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: /Report by month/ }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('rowheader', { name: 'Total' })).toBeInTheDocument();
  });

  it('explains that a campaign does not exist', async () => {
    renderWithProviders(<App />, '/campaigns/1');

    expect(await screen.findByText('This campaign does not exist')).toBeInTheDocument();
  });
});

describe('Login', () => {
  it('rejects empty fields and a wrong password, then opens Overview', async () => {
    stubFetch({ '/api/v1/health': { body: HEALTH }, '/api/v1/ready': { body: READY } });
    renderWithProviders(<App />, '/login');
    const submit = screen.getByRole('button', { name: 'Sign in' });

    fireEvent.click(submit);
    expect(screen.getByText('Enter your password')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('incorrect');

    fireEvent.click(screen.getByRole('button', { name: 'Fill in demo account' }));
    fireEvent.click(submit);
    expect(
      await screen.findByRole('heading', { name: 'Overview' }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});
