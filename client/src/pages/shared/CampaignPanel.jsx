import { useState } from 'react';
import { Link } from 'react-router';
import { DataTable } from '../../components/DataTable.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Panel } from '../../components/Panel.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { HIGH_PERFORMANCE_ROI } from '../../constants/campaigns.js';
import { useRequest } from '../../hooks/useRequest.js';
import { listCampaigns } from '../../services/campaignService.js';
import { OVERVIEW_COLUMNS } from '../campaigns/campaignColumns.jsx';
import { DebouncedSearch } from '../../components/DebouncedSearch.jsx';
import styles from './CampaignPanel.module.css';

const PAGE_SIZE = 10;
const PERFORMANCE_FILTERS = [
  { value: '', label: 'All' },
  { value: 'high', label: `High performance, ROI from ${HIGH_PERFORMANCE_ROI}%` },
  { value: 'low', label: 'Underperforming, ROI below 0%' },
];

/** The best and the worst campaigns of the period. query: period and page filters. */
export function CampaignPanel({ label, query }) {
  const [view, setView] = useState({
    performance: '',
    search: '',
    sort: 'profit',
    order: 'desc',
    page: 1,
  });
  const {
    data: result,
    error,
    isLoading,
  } = useRequest(listCampaigns, { ...query, ...view, limit: PAGE_SIZE });

  function changeView(changes) {
    // The search reports with a delay, and "view" may be older than the last sorting
    setView((current) => ({ ...current, page: 1, ...changes }));
  }

  function handlePerformanceChange(performance) {
    // Underperforming campaigns start from the biggest loss.
    const order = performance === 'low' ? 'asc' : 'desc';
    changeView({ performance, sort: 'profit', order });
  }

  return (
    <Panel
      label={label}
      title="Campaign performance"
      actions={<Link to="/campaigns">All campaigns</Link>}
    >
      <div className={styles.toolbar}>
        <Tabs
          label="Performance"
          options={PERFORMANCE_FILTERS}
          value={view.performance}
          onChange={handlePerformanceChange}
        />
        <div className={styles.search}>
          <DebouncedSearch
            label="Search campaigns in this table"
            placeholder="Name or ID"
            value={view.search}
            onChange={(search) => changeView({ search })}
          />
        </div>
      </div>
      {error ? (
        <LoadError error={error} />
      ) : (
        <DataTable
          caption="Campaign performance for the selected period"
          columns={OVERVIEW_COLUMNS}
          rows={result?.data}
          isLoading={isLoading}
          skeletonRowCount={PAGE_SIZE}
          sort={{ key: view.sort, order: view.order }}
          onSort={({ key, order }) => changeView({ sort: key, order })}
          emptyState={
            <EmptyState label="0 campaigns" title="No campaigns match">
              Change the quick filter, the search text or the period.
            </EmptyState>
          }
        />
      )}
      {result && (
        <Pagination
          page={result.meta.page}
          limit={PAGE_SIZE}
          total={result.meta.total}
          onChange={(page) => changeView({ page })}
        />
      )}
    </Panel>
  );
}
