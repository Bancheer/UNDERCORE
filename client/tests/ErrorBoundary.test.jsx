import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../src/components/ErrorBoundary.jsx';

function BrokenPage() {
  throw new Error('Failed to fetch dynamically imported module');
}

it('shows a message instead of a broken page and recovers on the next page', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}); // React reports the error too

  const { rerender } = render(
    <ErrorBoundary resetKey="/reports">
      <BrokenPage />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('This page could not be shown');
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();

  rerender(
    <ErrorBoundary resetKey="/campaigns">
      <p>Campaigns</p>
    </ErrorBoundary>,
  );
  expect(screen.getByText('Campaigns')).toBeInTheDocument();
});
