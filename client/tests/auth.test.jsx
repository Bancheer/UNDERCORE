import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.jsx';
import { AppProviders } from '../src/context/AppProviders.jsx';
import { resetDemoData } from '../src/mocks/demoStore.js';

const ADMIN = {
  id: 1,
  fullName: 'Alex Morgan',
  email: 'demo@undercore.example',
  role: 'admin',
};
const BUYER = {
  id: 2,
  fullName: 'Nina Kovac',
  email: 'nina@undercore.example',
  role: 'media_buyer',
};
const WAIT = { timeout: 5000 };

const ok = (data) => ({ status: 200, body: { success: true, data } });
const fail = (status, code, message = 'Failed', details) => ({
  status,
  body: { success: false, error: { code, message, details } },
});
const NO_SESSION = fail(401, 'UNAUTHENTICATED');
const NO_CONTENT = { status: 204 };

/** answers: { 'POST /auth/login': answer }. An answer can also be an Error. */
function stubApi(answers) {
  const all = {
    'GET /health': ok({ version: '0.1.0', uptimeSeconds: 1 }),
    'GET /ready': ok({ status: 'ready' }),
    ...answers,
  };
  const fetchMock = vi.fn(async (url, { method }) => {
    const answer = all[`${method} ${url.replace('/api/v1', '')}`];
    if (answer instanceof Error) throw answer;
    return answer.body
      ? Response.json(answer.body, { status: answer.status })
      : new Response(null, { status: answer.status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { all, fetchMock };
}

function openApp(path) {
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </AppProviders>,
  );
}

const findHeading = (name) => screen.findByRole('heading', { level: 1, name }, WAIT);
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => resetDemoData());

describe('login', () => {
  it('asks to sign in and then opens the page that was requested', async () => {
    const { fetchMock } = stubApi({
      'GET /auth/me': NO_SESSION,
      'POST /auth/login': ok(ADMIN),
    });
    openApp('/campaigns');
    await findHeading('Sign in');
    expect(screen.queryByText('Your session has ended. Sign in again.')).toBeNull();

    type('Email', ADMIN.email);
    type('Password', 'secret password');
    fireEvent.click(screen.getByLabelText('Remember me'));
    click('Sign in');

    expect(await findHeading('Campaigns')).toBeInTheDocument();
    const [, options] = fetchMock.mock.calls.find(([url]) => url.endsWith('/login'));
    expect(JSON.parse(options.body)).toEqual({
      email: ADMIN.email,
      password: 'secret password',
      remember: true,
    });
  });

  it('checks the fields before sending anything', async () => {
    const { fetchMock } = stubApi({ 'GET /auth/me': NO_SESSION });
    openApp('/login');
    click('Sign in');

    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/v1/auth/me']);
    await findHeading('Sign in');
  });

  it('shows the answer of the server and lets the person try again', async () => {
    stubApi({
      'GET /auth/me': NO_SESSION,
      'POST /auth/login': fail(
        401,
        'INVALID_CREDENTIALS',
        'Email or password is incorrect',
      ),
    });
    openApp('/login');
    click('Fill in demo account');
    click('Sign in');

    expect(await screen.findByRole('alert')).toHaveTextContent('incorrect');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('skips the form when the session is still valid', async () => {
    stubApi({ 'GET /auth/me': ok(ADMIN) });
    openApp('/login');
    expect(await findHeading('Overview')).toBeInTheDocument();
  });

  it('does not call a broken server a missing session', async () => {
    const { all } = stubApi({ 'GET /auth/me': new TypeError('Failed to fetch') });
    openApp('/campaigns');
    expect(await screen.findByRole('alert')).toHaveTextContent('server is not available');

    all['GET /auth/me'] = ok(ADMIN);
    click('Try again');
    expect(await findHeading('Campaigns')).toBeInTheDocument();
  });
});

describe('signing out', () => {
  const signOut = async () => {
    fireEvent.click(screen.getAllByRole('button', { name: /^Account menu/ })[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  };

  it('returns to the login page', async () => {
    stubApi({ 'GET /auth/me': ok(ADMIN), 'POST /auth/logout': NO_CONTENT });
    openApp('/team');
    await findHeading('Team');
    await signOut();

    expect(await findHeading('Sign in')).toBeInTheDocument();
  });

  it('warns when the server did not end the session', async () => {
    stubApi({ 'GET /auth/me': ok(ADMIN), 'POST /auth/logout': new TypeError('offline') });
    openApp('/team');
    await findHeading('Team');
    await signOut();

    expect(await screen.findByText(/You are still signed in/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Team' })).toBeInTheDocument();
  });
});

describe('roles', () => {
  const getLinks = () =>
    within(screen.getByRole('navigation', { name: 'Main' }))
      .getAllByRole('link')
      .map((link) => link.getAttribute('aria-label'));

  it('shows all pages to an administrator', async () => {
    stubApi({ 'GET /auth/me': ok(ADMIN) });
    openApp('/system');
    await findHeading(/status/i);
    expect(getLinks()).toHaveLength(10);
  });

  it('hides the pages of an administrator from a media buyer', async () => {
    stubApi({ 'GET /auth/me': ok(BUYER) });
    openApp('/system');
    await findHeading(/status/i);

    expect(getLinks()).toEqual([
      'Overview',
      'Campaigns',
      'Analytics',
      'Reports',
      'Notifications',
      'Settings',
    ]);
  });

  it.each(['/team', '/integrations', '/traffic-sources', '/activity-logs'])(
    'does not open %s for a media buyer by its address',
    async (path) => {
      stubApi({ 'GET /auth/me': ok(BUYER) });
      openApp(path);
      expect(await findHeading('No access')).toBeInTheDocument();
    },
  );

  it('shows a media buyer only their own campaigns', async () => {
    stubApi({ 'GET /auth/me': ok(BUYER) });
    openApp('/campaigns');
    await findHeading('Campaigns');

    const table = await screen.findByRole('table', undefined, WAIT);
    await waitFor(() =>
      expect(within(table).getAllByText('Nina Kovac')[0]).toBeVisible(),
    );
    expect(within(table).queryByText('Tom Becker')).toBeNull();
  });
});

describe('settings', () => {
  const fillPasswords = () => {
    type('Current password', 'old password 1');
    type('New password', 'new password 12');
    type('Repeat the new password', 'new password 12');
    click('Change password');
  };

  it('saves the profile and shows the new name in the menu', async () => {
    stubApi({
      'GET /auth/me': ok(BUYER),
      'PATCH /auth/me': ok({ ...BUYER, fullName: 'Nina Brown' }),
    });
    openApp('/settings');
    await screen.findByLabelText('Full name', undefined, WAIT);
    type('Full name', 'Nina Brown');
    click('Save profile');

    const menus = await screen.findAllByRole('button', {
      name: 'Account menu, Nina Brown',
    });
    expect(menus.length).toBeGreaterThan(0);
  });

  it('shows a mistake found by the server next to its field', async () => {
    const field = 'currentPassword';
    stubApi({
      'GET /auth/me': ok(BUYER),
      'PATCH /auth/password': fail(422, 'VALIDATION_ERROR', 'Invalid', [
        { field, message: 'The current password is incorrect' },
      ]),
    });
    openApp('/settings');
    await screen.findByLabelText('Current password', undefined, WAIT);
    fillPasswords();

    expect(
      await screen.findByText('The current password is incorrect'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toBeInvalid();
  });

  it('opens the login page when the session has ended meanwhile', async () => {
    stubApi({ 'GET /auth/me': ok(BUYER), 'PATCH /auth/password': NO_SESSION });
    openApp('/settings');
    await screen.findByLabelText('Current password', undefined, WAIT);
    fillPasswords();

    expect(await findHeading('Sign in')).toBeInTheDocument();
    expect(screen.getByText('Your session has ended. Sign in again.')).toBeVisible();
  });
});
