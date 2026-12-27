import { Link, useParams } from 'react-router';
import { ActivityList } from '../../components/ActivityList.jsx';
import { ChartPanel } from '../../components/ChartPanel.jsx';
import { DateRangePicker } from '../../components/DateRangePicker.jsx';
import { DetailList } from '../../components/DetailList.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { StatusIndicator } from '../../components/StatusIndicator.jsx';
import { getRoleLabel } from '../../constants/users.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import { getUser, listActivity } from '../../services/adminService.js';
import {
  getDashboardChart,
  getDashboardSummary,
  getSourceDistribution,
} from '../../services/dashboardService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import { formatDate, formatDateTime, formatInteger } from '../../utils/format.js';
import { CampaignPanel } from '../shared/CampaignPanel.jsx';
import { KpiGrid } from '../shared/KpiGrid.jsx';
import { SourcePanel } from '../shared/SourcePanel.jsx';

const ACTIVITY_LIMIT = 8;

/** The address holds the id: /team/2 */
export function MemberPage() {
  const { userId } = useParams();
  // A new key resets the search and the sorting when another person opens.
  return <Member key={userId} id={userId} />;
}

/**
 * Results of one person. The server needs nothing new for this page: the dashboard
 * endpoints already accept userId as a filter.
 */
function Member({ id }) {
  const [filters, setFilters] = useQueryFilters(DEFAULT_RANGE_FILTERS);
  const query = { ...resolveDateRange(filters), userId: id };

  const { data: user, error } = useRequest(getUser, { id });
  const summary = useRequest(getDashboardSummary, query);
  const chart = useRequest(getDashboardChart, query);
  const sources = useRequest(getSourceDistribution, query);
  const activity = useRequest(listActivity, { userId: id, limit: ACTIVITY_LIMIT });

  if (error) {
    return (
      <>
        <PageHeader label="07 // Team" title="User" />
        {['NOT_FOUND', 'VALIDATION_ERROR'].includes(error.code) ? (
          <EmptyState label="Not found" title="This user does not exist">
            Check the address or <Link to="/team">open the team</Link>.
          </EmptyState>
        ) : (
          <LoadError error={error} />
        )}
      </>
    );
  }

  function getFallback(request) {
    if (request.error) {
      return <LoadError error={request.error} />;
    }
    if (request.data?.length === 0) {
      return (
        <EmptyState label="0 records" title="No statistics for this period">
          Select another period or assign campaigns to this user.
        </EmptyState>
      );
    }
    return null;
  }

  return (
    <>
      <PageHeader label="07 // Individual performance" title={user?.fullName ?? 'User'}>
        <DateRangePicker value={filters} onChange={setFilters} />
      </PageHeader>

      <PanelGrid>
        <PanelCell>
          {summary.error ? (
            <LoadError error={summary.error} />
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
        </PanelCell>

        <PanelCell span={8}>
          <ChartPanel
            label="01"
            title="Performance"
            days={chart.data}
            fallback={getFallback(chart)}
          />
        </PanelCell>
        <PanelCell span={4}>
          <Panel label="02" title="Account">
            {user && (
              <DetailList
                items={[
                  {
                    label: 'Status',
                    value: (
                      <StatusIndicator state={user.isActive ? 'active' : 'inactive'} />
                    ),
                  },
                  { label: 'Role', value: getRoleLabel(user.role) },
                  { label: 'Email', value: user.email },
                  { label: 'Last login', value: formatDateTime(user.lastLoginAt) },
                  { label: 'Created', value: formatDate(user.createdAt) },
                ]}
              />
            )}
          </Panel>
        </PanelCell>

        <PanelCell span={6}>
          <SourcePanel sources={sources.data} fallback={getFallback(sources)} />
        </PanelCell>
        <PanelCell span={6}>
          <Panel label="04" title="What this person changed">
            {activity.error && <LoadError error={activity.error} />}
            <ActivityList items={activity.data?.data ?? []} hasObjects />
            {activity.data?.data.length === 0 && (
              <EmptyState label="0 records" title="No changes yet">
                Everything this person edits will appear here.
              </EmptyState>
            )}
          </Panel>
        </PanelCell>

        <PanelCell>
          <CampaignPanel label="05" query={query} />
        </PanelCell>
      </PanelGrid>
    </>
  );
}
