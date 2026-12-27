import { Navigate, Outlet, useLocation } from 'react-router';
import { Button } from '../components/Button.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { ForbiddenPage } from '../pages/ForbiddenPage.jsx';

/**
 * Shows the pages inside only to people who are signed in.
 *
 * This is convenience, not protection: anyone can change code in their own browser. Data
 * is protected by the server, which checks every request again.
 */
export function RequireAuth() {
  const { status, error, isByChoice, reload } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return null; // the answer comes in a moment, a flash of the login page would confuse
  }
  if (status === 'error') {
    return (
      <EmptyState
        tone="error"
        label={error.code ?? 'Error'}
        title="The server is not available"
        action={
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        }
      >
        {error.message}.
      </EmptyState>
    );
  }
  if (status === 'signedOut') {
    // After signing in the person returns to the page they wanted to open. After signing
    // out on purpose they do not: the next person may be somebody else.
    const state = isByChoice ? null : { from: location.pathname + location.search };
    return <Navigate to="/login" replace state={state} />;
  }
  return <Outlet />;
}

/** Shows the pages inside only to one role. Must be inside RequireAuth. */
export function RequireRole({ role }) {
  const { user } = useAuth();
  return user.role === role ? <Outlet /> : <ForbiddenPage />;
}
