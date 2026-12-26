import { useDataRefresh } from '../hooks/useDataRefresh.js';
import { Button } from './Button.jsx';
import { EmptyState } from './EmptyState.jsx';

/** The same failure message for every panel that loads data. */
export function LoadError({ error }) {
  const { refresh } = useDataRefresh();

  return (
    <EmptyState
      tone="error"
      label={error.code ?? 'Error'}
      title="Data was not loaded"
      action={
        <Button variant="secondary" onClick={refresh}>
          Try again
        </Button>
      }
    >
      {error.message}. Your filters are saved.
    </EmptyState>
  );
}
