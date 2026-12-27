import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CampaignsPage } from '../src/pages/campaigns/CampaignsPage.jsx';
import { click, renderWithProviders, type } from './helpers/render.jsx';
import { CAMPAIGN, fail, ok, stubApi } from './helpers/stubApi.js';

/** Fifty campaigns that the fake server cuts into pages. */
function answerList({ query }) {
  const page = Number(query.page);
  const limit = Number(query.limit);
  const total = query.search ? 1 : 50;
  const length = Math.max(0, Math.min(limit, total - (page - 1) * limit));
  const rows = Array.from({ length }, (_, index) => ({
    ...CAMPAIGN,
    id: 433 + (page - 1) * limit + index,
  }));
  return ok(rows, { page, limit, total, statusCounts: { all: total, active: total } });
}

async function renderPage(path = '/campaigns', answers = {}) {
  const api = stubApi({ 'GET /campaigns': answerList, ...answers });
  renderWithProviders(<CampaignsPage />, path);
  const create = screen.getByRole('button', { name: 'Create campaign' });
  await waitFor(() => expect(create).toBeEnabled());

  const getListQueries = () =>
    api.requests
      .filter((request) => request.name === 'GET /campaigns')
      .map((request) => request.query);
  const findRequest = (name) => api.requests.find((request) => request.name === name);
  return { getListQueries, findRequest };
}

describe('Campaigns page', () => {
  it('asks the server for one page at a time', async () => {
    const { getListQueries } = await renderPage();
    expect(await screen.findByText('1–20 of 50')).toBeInTheDocument();

    click('Next page');
    expect(await screen.findByText('21–40 of 50')).toBeInTheDocument();
    expect(getListQueries().at(-1)).toMatchObject({ page: '2', limit: '20' });
  });

  it('opens the last page when the address names one that is gone', async () => {
    await renderPage('/campaigns?page=9');
    expect(await screen.findByText('41–50 of 50')).toBeInTheDocument();
  });

  it('sends filters from the address, but not the empty ones', async () => {
    const { getListQueries } = await renderPage('/campaigns?search=CMP-00433');
    expect(await screen.findByText('1–1 of 1')).toBeInTheDocument();

    const [query] = getListQueries();
    expect(query.search).toBe('CMP-00433');
    // The API refuses unknown names, and "range" is only for the page
    expect(Object.keys(query).sort()).toEqual(
      ['from', 'limit', 'order', 'page', 'search', 'sort', 'to'].sort(),
    );

    click('Clear filters');
    expect(await screen.findByText('1–20 of 50')).toBeInTheDocument();
  });

  it('marks the sorted column and turns the order around', async () => {
    const { getListQueries } = await renderPage();
    const header = screen.getByRole('columnheader', { name: 'ROI' });

    click('ROI');
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'descending'));
    click('ROI');
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'ascending'));
    expect(getListQueries().at(-1)).toMatchObject({ sort: 'roi', order: 'asc' });
  });

  it('checks the form and then creates a campaign', async () => {
    const { findRequest } = await renderPage('/campaigns', {
      'POST /campaigns': ok(CAMPAIGN),
    });
    click('Create campaign');
    const dialog = within(screen.getByRole('dialog'));

    click('Create campaign', dialog);
    expect(dialog.getByText('Select a country')).toBeInTheDocument();
    expect(findRequest('POST /campaigns')).toBeUndefined();
    expect(dialog.queryByText('Old Ads (archived)')).not.toBeInTheDocument();

    type('Campaign name', 'New offer', dialog);
    type('Traffic source', '3', dialog);
    type('Media buyer', '2', dialog);
    type('Country', 'DE', dialog);
    type('Vertical', 'Travel', dialog);
    type('Daily budget, USD', '150.50', dialog);
    click('Create campaign', dialog);

    expect(await screen.findByText('Created: New offer')).toBeInTheDocument();
    expect(findRequest('POST /campaigns').body).toEqual({
      name: 'New offer',
      status: 'draft',
      trafficSourceId: 3,
      assignedUserId: 2,
      countryCode: 'DE',
      vertical: 'Travel',
      dailyBudget: '150.50',
    });
  });

  it('shows a mistake found by the server next to its field', async () => {
    await renderPage('/campaigns?search=CMP-00433', {
      'PATCH /campaigns/433': fail(422, 'VALIDATION_ERROR', 'Invalid', [
        { field: 'assignedUserId', message: 'The user must be an active media buyer' },
      ]),
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Actions: / }));
    click('Edit');
    const dialog = within(screen.getByRole('dialog'));
    click('Save changes', dialog);

    expect(
      await dialog.findByText('The user must be an active media buyer'),
    ).toBeInTheDocument();
    expect(dialog.getByLabelText('Media buyer')).toBeInvalid();
  });

  it('archives a campaign only after confirmation', async () => {
    const { findRequest } = await renderPage('/campaigns?search=CMP-00433', {
      'POST /campaigns/bulk-archive': ok({ archived: 1 }),
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Actions: / }));
    click('Archive');
    expect(findRequest('POST /campaigns/bulk-archive')).toBeUndefined();

    click('Archive', within(screen.getByRole('dialog')));

    expect(await screen.findByText(`Archived: ${CAMPAIGN.name}`)).toBeInTheDocument();
    expect(findRequest('POST /campaigns/bulk-archive').body).toEqual({ ids: [433] });
  });

  it('offers a retry when loading fails', async () => {
    let isBroken = true;
    await renderPage('/campaigns', {
      'GET /campaigns': (request) =>
        isBroken ? fail(503, 'DATABASE_UNAVAILABLE') : answerList(request),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Data was not loaded');

    isBroken = false;
    click('Try again');
    expect(await screen.findByText('1–20 of 50')).toBeInTheDocument();
  });
});
