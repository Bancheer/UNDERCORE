import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { click, findHeading, openApp, type, WAIT } from './helpers/render.jsx';
import {
  ADMIN,
  BUYER,
  fail,
  NO_CONTENT,
  NO_SESSION,
  ok,
  stubApi,
} from './helpers/stubApi.js';

describe('login', () => {
  it('asks to sign in and then opens the page that was requested', async () => {
    const { requests } = stubApi({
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
    const { body } = requests.find((request) => request.name === 'POST /auth/login');
    expect(body).toEqual({
      email: ADMIN.email,
      password: 'secret password',
      remember: true,
    });
  });

  it('checks the fields before sending anything', async () => {
    const { requests } = stubApi({ 'GET /auth/me': NO_SESSION });
    openApp('/login');
    click('Sign in');

    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(requests.map((request) => request.name)).not.toContain('POST /auth/login');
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

describe('public demo', () => {
  const VISITOR = { ...ADMIN, isDemo: true };

  it('opens without a password and says that it is a demo', async () => {
    const { requests } = stubApi({
      'GET /auth/me': NO_SESSION,
      'GET /auth/demo': ok({ isAvailable: true }),
      'POST /auth/demo': ok(VISITOR),
    });
    openApp('/login');
    fireEvent.click(await screen.findByRole('button', { name: 'View as administrator' }));

    expect(await findHeading('Overview')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Demo' })).toBeVisible();
    const sent = requests.find((request) => request.name === 'POST /auth/demo');
    expect(sent.body).toEqual({ role: 'admin' });
  });

  it('is not offered when the server has none', async () => {
    stubApi({ 'GET /auth/me': NO_SESSION });
    openApp('/login');
    await findHeading('Sign in');
    expect(screen.queryByText('Live demo')).toBeNull();
  });

  it('switches to the other role', async () => {
    stubApi({
      'GET /auth/me': ok(VISITOR),
      'POST /auth/demo': ok({ ...BUYER, isDemo: true }),
    });
    openApp('/team');
    await findHeading('Team');
    click('View as media buyer');

    expect(await findHeading('Overview')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View as administrator' })).toBeVisible();
  });

  it('changes the theme without asking the server', async () => {
    const { requests } = stubApi({ 'GET /auth/me': ok(VISITOR) });
    openApp('/system');
    await findHeading(/status/i);
    click('Light theme');

    expect(await screen.findByRole('button', { name: 'Dark theme' })).toBeVisible();
    expect(requests.every(({ name }) => name.startsWith('GET'))).toBe(true);
  });

  it('is not mentioned to an ordinary user', async () => {
    stubApi({ 'GET /auth/me': ok(ADMIN) });
    openApp('/system');
    await findHeading(/status/i);
    expect(screen.queryByRole('complementary', { name: 'Demo' })).toBeNull();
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

describe('notification rules', () => {
  it('sends the threshold as a number', async () => {
    const { requests } = stubApi({
      'GET /auth/me': ok(BUYER),
      'PATCH /settings/alerts': ({ body }) => ok(body),
    });
    openApp('/settings');
    await screen.findByLabelText('ROI threshold, %', undefined, WAIT);
    type('ROI threshold, %', '-5');
    click('Save rules');

    expect(await screen.findByText('Notification rules saved')).toBeInTheDocument();
    const sent = requests.find((request) => request.name === 'PATCH /settings/alerts');
    expect(sent.body).toMatchObject({ minRoi: -5, lowRoi: true });
  });
});
