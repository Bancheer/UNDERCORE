import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, openApp, WAIT } from './helpers/render.jsx';
import { CAMPAIGN, fail, NO_CONTENT, ok, stubApi } from './helpers/stubApi.js';

const MOCK = {
  id: 1,
  provider: 'mock',
  isEnabled: true,
  connectionStatus: 'connected',
  syncIntervalMinutes: 10,
  config: {},
  lastCheckedAt: null,
  lastSync: null,
};
const ANSWERS = {
  'GET /integrations': ok([MOCK]),
  'GET /integrations/1/logs': ok([]),
};

afterEach(() => vi.unstubAllGlobals());

describe('IntegrationsPage', () => {
  it('synchronizes and reads the history again', async () => {
    const { requests } = stubApi({
      ...ANSWERS,
      'POST /integrations/1/sync': ok({ recordsProcessed: 87 }),
    });
    openApp('/integrations');
    await screen.findByRole('button', { name: 'Sync now' }, WAIT);
    click('Sync now');

    expect(screen.getByRole('button', { name: 'Test' })).toBeDisabled();
    expect(await screen.findByText('Synchronized: 87 records')).toBeInTheDocument();
    expect(
      requests.filter(({ name }) => name === 'GET /integrations/1/logs'),
    ).toHaveLength(2);
  });

  it('shows why a connection failed and unlocks the buttons', async () => {
    stubApi({
      ...ANSWERS,
      'POST /integrations/1/test': fail(502, 'TIMEOUT', 'The provider did not answer'),
    });
    openApp('/integrations');
    await screen.findByRole('button', { name: 'Test' }, WAIT);
    click('Test');

    expect(await screen.findByText('The provider did not answer')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Test' })).toBeEnabled();
  });

  it('links a campaign and removes another link', async () => {
    const { requests } = stubApi({
      ...ANSWERS,
      'GET /integrations/1/campaigns': ok([
        { externalId: 'x-1', name: 'Free one', status: 'active', campaign: null },
        {
          externalId: 'x-2',
          name: 'Taken one',
          status: 'active',
          campaign: { id: 7, name: 'Our seventh' },
        },
      ]),
      'POST /integrations/1/links': ok({ recordsProcessed: 30 }),
      'DELETE /integrations/1/links': NO_CONTENT,
    });
    openApp('/integrations');
    await screen.findByRole('button', { name: 'Campaigns' }, WAIT);
    click('Campaigns');

    const select = await screen.findByLabelText('Campaign for Free one');
    await within(select).findByRole('option', { name: CAMPAIGN.name });
    fireEvent.change(select, { target: { value: '433' } });
    await screen.findByText('Linked: Free one');
    click('Unlink Taken one');
    await screen.findByText('The link is removed: Taken one');

    const changes = requests.filter(({ name }) => name.endsWith('/links'));
    expect(changes[0].body).toEqual({ externalId: 'x-1', campaignId: 433 });
    expect(changes[1].query).toEqual({ externalId: 'x-2' });
  });
});
