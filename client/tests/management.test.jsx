import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getToday } from '../src/utils/dates.js';
import { click, findHeading, openApp, type, WAIT } from './helpers/render.jsx';
import { BUYER, CAMPAIGN, fail, ok, stubApi } from './helpers/stubApi.js';

/** Opens the page and returns a function that finds what was sent to an address. */
async function openPage(path, title, answers) {
  const { requests } = stubApi(answers);
  openApp(path);
  await findHeading(title);
  return (name) => requests.filter((request) => request.name === name);
}

const getDialog = () => within(screen.getByRole('dialog'));
const REASONS = [{ field: 'assignedUserId', message: 'The user must be active' }];

describe('Team', () => {
  it('checks the password before it creates an account', async () => {
    const findRequests = await openPage('/team', 'Team', { 'POST /users': ok(BUYER) });
    click('Create user');
    type('Full name', 'Nora New', getDialog());
    type('Email', 'nora@example.com', getDialog());
    type('First password', 'short', getDialog());
    click('Create user', getDialog());

    expect(getDialog().getByText('Use at least 12 characters')).toBeInTheDocument();
    expect(findRequests('POST /users')).toHaveLength(0);

    type('First password', 'long enough password', getDialog());
    click('Create user', getDialog());

    expect(await screen.findByText('Saved: Nora New')).toBeInTheDocument();
    expect(findRequests('POST /users')[0].body).toEqual({
      fullName: 'Nora New',
      email: 'nora@example.com',
      role: 'media_buyer',
      password: 'long enough password',
    });
  });

  it('leaves the password out when it is not changed', async () => {
    const findRequests = await openPage('/team', 'Team', { 'PATCH /users/2': ok(BUYER) });
    fireEvent.click(await screen.findByRole('button', { name: 'Actions: Nina Kovac' }));
    click('Edit');
    click('Save changes', getDialog());

    await screen.findByText('Saved: Nina Kovac');
    expect(findRequests('PATCH /users/2')[0].body).not.toHaveProperty('password');
  });

  it('offers campaigns of other buyers, also archived ones', async () => {
    const row = (id, name, ownerId, status) => ({
      ...CAMPAIGN,
      ...{ id, name, status },
      assignedUser: { id: ownerId, name: 'Somebody' },
    });
    const campaigns = [
      row(1, 'Already here', BUYER.id, 'active'),
      row(2, 'Active one', 9, 'active'),
      row(3, 'Archived one', 9, 'archived'),
    ];
    const findRequests = await openPage('/team', 'Team', {
      'GET /campaigns': ok(campaigns, { page: 1, limit: 100, total: 3 }),
      'POST /users/2/campaigns': ok({ assigned: 2 }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Actions: Nina Kovac' }));
    click('Assign campaigns');

    fireEvent.click(await getDialog().findByLabelText('Active one'));
    fireEvent.click(getDialog().getByLabelText('Archived one'));
    expect(getDialog().queryByLabelText('Already here')).not.toBeInTheDocument();
    click('Assign: 2', getDialog());

    await screen.findByText('Assigned to Nina Kovac: 2');
    expect(findRequests('POST /users/2/campaigns')[0].body).toEqual({ ids: [2, 3] });
  });
});

describe('Traffic Sources', () => {
  it('shows a conflict inside the window and keeps the text', async () => {
    await openPage('/traffic-sources', 'Traffic Sources', {
      'POST /traffic-sources': fail(409, 'CONFLICT', 'This name already exists'),
    });
    click('Create source');
    type('Source name', 'Google Ads', getDialog());
    click('Create source', getDialog());

    expect(await getDialog().findByText(/already exists/)).toBeInTheDocument();
    expect(getDialog().getByLabelText('Source name')).toHaveValue('Google Ads');
  });
});

describe('Campaign page', () => {
  const PATH = '/campaigns/433';

  it('checks manual statistics and sends counters as numbers', async () => {
    const findRequests = await openPage(PATH, CAMPAIGN.name, {
      'POST /campaigns/433/statistics': ok({}),
    });
    click('Add statistics');
    type('Impressions', '100', getDialog());
    type('Clicks', '101', getDialog());
    type('Conversions', '1', getDialog());
    type('Spend, USD', '10,5', getDialog());
    type('Revenue, USD', '0', getDialog());
    click('Save statistics', getDialog());

    expect(getDialog().getByText('Clicks cannot exceed impressions')).toBeInTheDocument();
    expect(getDialog().getByText(/amount such as/)).toBeInTheDocument();

    type('Clicks', '10', getDialog());
    type('Spend, USD', '10.50', getDialog());
    click('Save statistics', getDialog());

    await screen.findByText(/^Saved statistics for/);
    expect(findRequests('POST /campaigns/433/statistics')[0].body).toEqual({
      date: getToday(),
      impressions: 100,
      clicks: 10,
      conversions: 1,
      spend: '10.50',
      revenue: '0',
    });
  });

  it('adds a note once, however fast the button is pressed', async () => {
    const findRequests = await openPage(PATH, CAMPAIGN.name, {
      'POST /campaigns/433/notes': ok({}),
    });
    type('New note', 'Check the landing page');
    click('Add note');
    click('Add note');

    await screen.findByText('Note added');
    expect(findRequests('POST /campaigns/433/notes')).toHaveLength(1);
    expect(screen.getByLabelText('New note')).toHaveValue('');
  });

  it('keeps the text of a note that was not saved', async () => {
    await openPage(PATH, CAMPAIGN.name, {
      'POST /campaigns/433/notes': fail(503, 'DATABASE_UNAVAILABLE', 'Try later'),
    });
    type('New note', 'Important');
    click('Add note');

    await screen.findByText('Try later');
    expect(screen.getByLabelText('New note')).toHaveValue('Important');
    expect(screen.getByRole('button', { name: 'Add note' })).toBeEnabled();
  });
});

describe('Notifications', () => {
  it('marks one notification as read and loads the list again', async () => {
    const alert = {
      id: 7,
      type: 'negative_profit',
      title: 'Negative profit',
      message: CAMPAIGN.name,
      value: '-5.00',
      campaignId: 433,
      createdAt: '2026-01-15T10:00:00.000Z',
    };
    let isRead = false;
    await openPage('/notifications', 'Notifications', {
      'GET /notifications': () =>
        ok([{ ...alert, isRead }], {
          page: 1,
          limit: 20,
          total: 1,
          unread: isRead ? 0 : 1,
        }),
      'PATCH /notifications/7/read': () => {
        isRead = true;
        return ok({});
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Mark as read/ }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Mark as read/ })).toBeNull(),
    );
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
  });
});

describe('Campaigns', () => {
  it('names the reason when the server refuses an action without a form', async () => {
    await openPage('/campaigns', 'Campaigns', {
      'POST /campaigns/433/duplicate': fail(
        422,
        'VALIDATION_ERROR',
        'The request contains invalid data',
        REASONS,
      ),
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Actions: / }));
    click('Duplicate');

    expect(await screen.findByText('The user must be active')).toBeInTheDocument();
  });

  it('forgets the text that was typed right before "Clear filters"', async () => {
    const findRequests = await openPage('/campaigns?country=DE', 'Campaigns');
    vi.useFakeTimers();
    type('Search by name or ID', 'solar');
    click('Clear filters');
    act(() => vi.advanceTimersByTime(1000));
    vi.useRealTimers();

    await waitFor(() =>
      expect(findRequests('GET /campaigns').at(-1).query).not.toHaveProperty('country'),
    );
    expect(findRequests('GET /campaigns').some(({ query }) => query.search)).toBe(false);
    expect(screen.getByLabelText('Search by name or ID')).toHaveValue('');
  });

  it('shows the shape of the table while the first page is loading', async () => {
    await openPage('/campaigns', 'Campaigns', {
      'GET /campaigns': () => new Promise(() => {}),
    });
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('No campaigns match')).not.toBeInTheDocument();
  });
});

describe('Date range', () => {
  it('applies only a correct custom range', async () => {
    const findRequests = await openPage('/analytics', 'Analytics');
    fireEvent.click(await screen.findByRole('button', { name: /Last 30 days/ }, WAIT));
    const apply = screen.getByRole('button', { name: 'Apply range' });

    type('From', '2026-02-10');
    type('To', '2026-02-01');
    expect(apply).toBeDisabled();
    expect(screen.getByText('The start date is after the end date')).toBeInTheDocument();

    type('To', '2026-02-12');
    fireEvent.click(apply);
    await waitFor(() =>
      expect(findRequests('GET /dashboard/trend').at(-1).query).toMatchObject({
        from: '2026-02-10',
        to: '2026-02-12',
      }),
    );
  });
});
