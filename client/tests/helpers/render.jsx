import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { App } from '../../src/App.jsx';
import { AppProviders } from '../../src/context/AppProviders.jsx';

/** Pages with charts are loaded separately, which takes longer on a busy computer. */
export const WAIT = { timeout: 5000 };

export function renderWithProviders(page, path = '/') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
    </AppProviders>,
  );
}

export function openApp(path) {
  return renderWithProviders(<App />, path);
}

export const findHeading = (name) =>
  screen.findByRole('heading', { level: 1, name }, WAIT);

/** container: screen, or within(element) to look only inside one window. */
export const type = (label, value, container = screen) =>
  fireEvent.change(container.getByLabelText(label), { target: { value } });

export const click = (name, container = screen) =>
  fireEvent.click(container.getByRole('button', { name }));
