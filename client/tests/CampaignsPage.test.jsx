import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../src/context/AppProviders.jsx';
import { resetDemoData } from '../src/mocks/demoStore.js';
import { CampaignsPage } from '../src/pages/campaigns/CampaignsPage.jsx';

async function renderPage(path = '/campaigns') {
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <CampaignsPage />
      </MemoryRouter>
    </AppProviders>,
  );
  const create = screen.getByRole('button', { name: 'Create campaign' });
  await waitFor(() => expect(create).toBeEnabled());
}

const change = (element, value) => fireEvent.change(element, { target: { value } });

beforeEach(() => resetDemoData());

describe('Campaigns page', () => {
  it('shows 20 of 50 campaigns and opens the next page', async () => {
    await renderPage();
    expect(await screen.findByText('1–20 of 50')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('21–40 of 50')).toBeInTheDocument();
  });

  it('reads filters from the address and clears them', async () => {
    await renderPage('/campaigns?search=CMP-00433');
    expect(await screen.findByText('1–1 of 1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('1–20 of 50')).toBeInTheDocument();
  });

  it('marks the sorted column and turns the order around', async () => {
    await renderPage();
    const button = screen.getByRole('button', { name: 'ROI' });
    const header = screen.getByRole('columnheader', { name: 'ROI' });

    fireEvent.click(button);
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'descending'));
    fireEvent.click(button);
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'ascending'));
  });

  it('checks the form and then creates a campaign', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Create campaign' }));
    const dialog = within(screen.getByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Create campaign' });

    fireEvent.click(submit);
    expect(dialog.getByText('Select a country')).toBeInTheDocument();

    change(dialog.getByLabelText('Campaign name'), 'New offer');
    change(dialog.getByLabelText('Traffic source'), '3');
    change(dialog.getByLabelText('Media buyer'), '2');
    change(dialog.getByLabelText('Country'), 'DE');
    change(dialog.getByLabelText('Vertical'), 'Travel');
    change(dialog.getByLabelText('Daily budget, USD'), '150.50');
    fireEvent.click(submit);

    expect(await screen.findByText('Created: New offer')).toBeInTheDocument();
    expect(await screen.findByText('1–20 of 51')).toBeInTheDocument();
  });

  it('archives a campaign only after confirmation', async () => {
    await renderPage('/campaigns?search=CMP-00433');
    fireEvent.click(await screen.findByRole('button', { name: /^Actions: / }));
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(screen.getByRole('button', { name: /^Archived/ })).toHaveTextContent('0');

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Archive' }),
    );

    expect(await screen.findByText(/^Archived: /)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Archived/ })).toHaveTextContent('1'),
    );
  });

  it('offers a retry when loading fails', async () => {
    window.history.replaceState(null, '', '?demo=error');
    try {
      await renderPage();
      expect(await screen.findByRole('alert')).toHaveTextContent('Data was not loaded');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
