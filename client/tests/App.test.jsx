import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.jsx';
import { ThemeProvider } from '../src/context/ThemeProvider.jsx';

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

function renderApp(path = '/') {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('System status page', () => {
  it('shows the loading state first and then the result', async () => {
    stubFetch({ '/api/v1/health': { body: HEALTH }, '/api/v1/ready': { body: READY } });

    renderApp();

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

    renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent('PostgreSQL');
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
  });

  it('reports the database as unknown when the API is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent('API is not responding');
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });

  it('requests the status again after a click', async () => {
    const fetchMock = stubFetch({
      '/api/v1/health': { body: HEALTH },
      '/api/v1/ready': { body: READY },
    });
    renderApp();
    await screen.findAllByText('Online');

    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await screen.findAllByText('Online');

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

describe('Application frame', () => {
  it('switches the theme and remembers it', async () => {
    stubFetch({ '/api/v1/health': { body: HEALTH }, '/api/v1/ready': { body: READY } });
    renderApp();
    await screen.findAllByText('Online');

    fireEvent.click(screen.getByRole('button', { name: 'Light theme' }));

    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('undercore.theme')).toBe('light');
  });

  it('shows the not found page for an unknown address', () => {
    renderApp('/missing');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
