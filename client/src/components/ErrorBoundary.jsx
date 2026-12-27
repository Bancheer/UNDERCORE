import { Component } from 'react';
import { Button } from './Button.jsx';
import { EmptyState } from './EmptyState.jsx';

/**
 * Shows a message when a page inside it breaks. Without it React removes the whole
 * application from the screen. The usual reason is an update of the site: a tab that was
 * opened before it asks for a script that the server does not have any more.
 *
 * This is the only class component here, because React has no hook for this task.
 */
export class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(previousProps) {
    // The person opened another page, which may work
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <EmptyState
        tone="error"
        label="Page error"
        title="This page could not be shown"
        action={<Button onClick={() => window.location.reload()}>Reload page</Button>}
      >
        UNDERCORE may have been updated while this tab was open.
      </EmptyState>
    );
  }
}
