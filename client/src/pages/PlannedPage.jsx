import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState.jsx';
import { PageHeader } from '../components/PageHeader.jsx';

/** Stands in for a page that a later phase will build. */
export function PlannedPage({ number, label, phase }) {
  return (
    <>
      <PageHeader label={`${number} // Not built yet`} title={label} />
      <EmptyState
        label={`Phase ${phase}`}
        title={`${label} is planned for phase ${phase}`}
      >
        Nothing works on this page yet. <Link to="/">Go to Overview</Link> or{' '}
        <Link to="/campaigns">open Campaigns</Link>.
      </EmptyState>
    </>
  );
}
