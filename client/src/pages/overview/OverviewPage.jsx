import { Download, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ActivityList } from '../../components/ActivityList.jsx';
import { Button } from '../../components/Button.jsx';
import { ChartPanel } from '../../components/ChartPanel.jsx';
import { DateRangePicker } from '../../components/DateRangePicker.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FilterBar } from '../../components/FilterBar.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { Select } from '../../components/Select.jsx';
import { COUNTRIES } from '../../constants/campaigns.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import { listActivity } from '../../services/adminService.js';
import { exportCampaigns, getFilterOptions } from '../../services/campaignService.js';
import {
  getDashboardChart,
  getDashboardSummary,
  getSourceDistribution,
} from '../../services/dashboardService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import { getToday } from '../../utils/dates.js';
import { downloadFile } from '../../utils/downloadFile.js';
import { formatDateRange, formatInteger } from '../../utils/format.js';
import { CampaignPanel } from '../shared/CampaignPanel.jsx';
import { KpiGrid } from '../shared/KpiGrid.jsx';
import { SourcePanel } from '../shared/SourcePanel.jsx';
import styles from './OverviewPage.module.css';

const ACTIVITY_LIMIT = 6;
const EMPTY_FILTERS = { sourceId: '', country: '', userId: '' };

function getComparisonText(summary, range) {
  if (!summary) {
    return 'Loading';
  }
  const comparison = summary.changes
    ? `Compared with ${formatDateRange(summary.previousRange)}`
    : 'No comparison: the previous period has no full history';

  return range.to === getToday()
    ? `${comparison}. Today is not finished yet`
    : comparison;
}

export function OverviewPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useQueryFilters({
    ...EMPTY_FILTERS,
    ...DEFAULT_RANGE_FILTERS,
    range: user.preferences.defaultDateRange,
  });
  const notify = useNotify();

  const { sourceId, country, userId } = filters;
  const range = resolveDateRange(filters);
  const query = { ...range, sourceId, country, userId };
  const activeFilterCount = [sourceId, country, userId].filter(Boolean).length;
  const [isFilterBarOpen, setIsFilterBarOpen] = useState(activeFilterCount > 0);

  const summary = useRequest(getDashboardSummary, query);
  const chart = useRequest(getDashboardChart, query);
  const sources = useRequest(getSourceDistribution, query);
  const { data: options } = useRequest(getFilterOptions);

  async function handleExport() {
    try {
      const file = await exportCampaigns({ ...query, sort: 'profit', order: 'desc' });
      downloadFile(`undercore-campaigns_${range.from}_${range.to}.csv`, file);
      notify('The file is saved');
    } catch (error) {
      notify(error.message, 'error');
    }
  }

  /** What a panel shows instead of its content, or null when there is content. */
  function getFallback({ data, error }) {
    if (error) {
      return <LoadError error={error} />;
    }
    if (data?.length === 0) {
      return (
        <EmptyState label="0 records" title="No statistics for this period">
          Select another period or change the filters.
        </EmptyState>
      );
    }
    return null;
  }

  return (
    <>
      <PageHeader label="01 // Performance monitor" title="Overview">
        <DateRangePicker value={filters} onChange={setFilters} />
        <Button
          variant="secondary"
          aria-expanded={isFilterBarOpen}
          onClick={() => setIsFilterBarOpen(!isFilterBarOpen)}
        >
          <SlidersHorizontal size={14} strokeWidth={1.5} aria-hidden="true" />
          Filters{activeFilterCount > 0 && `: ${activeFilterCount}`}
        </Button>
        <Button onClick={handleExport}>
          <Download size={14} strokeWidth={1.5} aria-hidden="true" />
          Export report
        </Button>
      </PageHeader>

      <div className={styles.workspace}>
        {isFilterBarOpen && (
          <div className={styles.filters}>
            <FilterBar
              onClear={
                activeFilterCount > 0 ? () => setFilters(EMPTY_FILTERS) : undefined
              }
            >
              <Select
                label="Traffic source"
                isLabelHidden
                placeholder="All sources"
                options={options?.sources ?? []}
                value={sourceId}
                onChange={(event) => setFilters({ sourceId: event.target.value })}
              />
              <Select
                label="Country"
                isLabelHidden
                placeholder="All countries"
                options={COUNTRIES}
                value={country}
                onChange={(event) => setFilters({ country: event.target.value })}
              />
              <Select
                label="Media buyer"
                isLabelHidden
                placeholder="All buyers"
                options={options?.buyers ?? []}
                value={userId}
                onChange={(event) => setFilters({ userId: event.target.value })}
              />
            </FilterBar>
          </div>
        )}

        <section className={styles.wide} aria-label="Key indicators">
          {summary.error ? (
            <div className={styles.surface}>
              <LoadError error={summary.error} />
            </div>
          ) : (
            <KpiGrid
              summary={summary.data}
              days={chart.data}
              lastMetric={{
                label: 'Active campaigns',
                value: summary.data && formatInteger(summary.data.activeCampaigns),
                note: 'Right now',
              }}
            />
          )}
          <p className={styles.comparison}>
            {summary.error ? '—' : getComparisonText(summary.data, range)}
          </p>
        </section>

        <div className={styles.chart}>
          <ChartPanel
            label="02"
            title="Performance"
            days={chart.data}
            fallback={getFallback(chart)}
          />
        </div>
        <div className={styles.sources}>
          <SourcePanel sources={sources.data} fallback={getFallback(sources)} />
        </div>
        <div className={styles.wide}>
          <CampaignPanel label="04" query={query} />
        </div>
        <div className={styles.wide}>
          <RecentActivity isAdmin={user.role === 'admin'} />
        </div>
      </div>
    </>
  );
}

/** The latest changes. They do not depend on the period above. */
function RecentActivity({ isAdmin }) {
  const { data: activity, error } = useRequest(listActivity, { limit: ACTIVITY_LIMIT });

  return (
    <Panel
      label="05"
      title="Recent activity"
      actions={isAdmin && <Link to="/activity-logs">All activity</Link>}
    >
      {error && <LoadError error={error} />}
      <ActivityList items={activity?.data ?? []} hasObjects />
      {activity?.data.length === 0 && (
        <EmptyState label="0 records" title="Nothing has changed yet">
          Edits, status changes and notes will appear here.
        </EmptyState>
      )}
    </Panel>
  );
}
