import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ActivityList } from '../../components/ActivityList.jsx';
import { Button } from '../../components/Button.jsx';
import { ChartPanel } from '../../components/ChartPanel.jsx';
import { DataTable } from '../../components/DataTable.jsx';
import { DateRangePicker } from '../../components/DateRangePicker.jsx';
import { DetailList } from '../../components/DetailList.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { IconButton } from '../../components/IconButton.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { StatusIndicator } from '../../components/StatusIndicator.jsx';
import { TrendChart } from '../../components/TrendChart.jsx';
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import { listActivity } from '../../services/adminService.js';
import {
  getCampaign,
  getCampaignStatistics,
  getFilterOptions,
} from '../../services/campaignService.js';
import {
  getDashboardChart,
  getDashboardSummary,
} from '../../services/dashboardService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import {
  formatCampaignId,
  formatDate,
  formatInteger,
  formatMoney,
} from '../../utils/format.js';
import { CampaignFormModal } from '../campaigns/CampaignFormModal.jsx';
import { KpiGrid } from '../shared/KpiGrid.jsx';
import { METRIC_COLUMNS, textColumn } from '../shared/metricColumns.jsx';
import { NotesPanel } from './NotesPanel.jsx';
import { StatisticsModal } from './StatisticsModal.jsx';

const STATISTICS_COLUMNS = [
  { key: 'date', label: 'Date', render: (row) => formatDate(row.date) },
  textColumn('dataSource', 'Source', (row) =>
    row.dataSource === 'manual' ? 'Manual' : 'Imported',
  ),
  METRIC_COLUMNS.impressions,
  METRIC_COLUMNS.clicks,
  METRIC_COLUMNS.conversions,
  METRIC_COLUMNS.spend,
  METRIC_COLUMNS.revenue,
  METRIC_COLUMNS.profit,
  METRIC_COLUMNS.roi,
  METRIC_COLUMNS.cpa,
];

/** The address holds the id: /campaigns/482 */
export function CampaignDetailsPage() {
  const { campaignId } = useParams();
  // A new key resets the open windows and the note when another campaign opens.
  return <CampaignDetails key={campaignId} id={Number(campaignId)} />;
}

function CampaignDetails({ id }) {
  const [filters, setFilters] = useQueryFilters(DEFAULT_RANGE_FILTERS);
  const [modal, setModal] = useState(null);
  const { refresh } = useDataRefresh();
  const notify = useNotify();

  const range = resolveDateRange(filters);
  const query = { ...range, campaignId: id };
  const { data: campaign, error } = useRequest(getCampaign, { ...range, id });
  const { data: summary } = useRequest(getDashboardSummary, query);
  const chart = useRequest(getDashboardChart, query);
  const statistics = useRequest(getCampaignStatistics, { ...range, id });
  const { data: activity } = useRequest(listActivity, {
    entityType: 'campaign',
    entityId: id,
    limit: 8,
  });
  const { data: options } = useRequest(getFilterOptions);

  if (error) {
    return (
      <>
        <PageHeader label="02 // Campaign" title="Campaign" />
        {['NOT_FOUND', 'VALIDATION_ERROR'].includes(error.code) ? (
          <EmptyState label="Not found" title="This campaign does not exist">
            Check the ID or <Link to="/campaigns">open all campaigns</Link>.
          </EmptyState>
        ) : (
          <LoadError error={error} />
        )}
      </>
    );
  }

  function handleSaved(message) {
    setModal(null);
    notify(message);
    refresh();
  }

  const noStatistics = (
    <EmptyState label="0 records" title="No statistics for this period">
      Select another period or add statistics by hand.
    </EmptyState>
  );

  return (
    <>
      <PageHeader
        label={`02 // ID / ${formatCampaignId(id)}`}
        title={campaign?.name ?? 'Campaign'}
      >
        <DateRangePicker value={filters} onChange={setFilters} />
        <Button
          variant="secondary"
          disabled={!campaign || !options || campaign.status === 'archived'}
          onClick={() => setModal({ type: 'campaign' })}
        >
          <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
          Edit
        </Button>
        <Button onClick={() => setModal({ type: 'statistics' })}>
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          Add statistics
        </Button>
      </PageHeader>

      <PanelGrid>
        <PanelCell>
          <KpiGrid
            summary={summary}
            days={chart.data}
            lastMetric={{
              label: 'Daily budget',
              value: campaign && formatMoney(campaign.dailyBudget),
              note: 'Limit per day',
            }}
          />
        </PanelCell>

        <PanelCell span={8}>
          <ChartPanel
            label="01"
            title="Daily performance"
            days={chart.data}
            fallback={
              chart.error ? (
                <LoadError error={chart.error} />
              ) : (
                chart.data?.length === 0 && noStatistics
              )
            }
          />
        </PanelCell>
        <PanelCell span={4}>
          <Panel label="02" title="Settings">
            {campaign && (
              <DetailList
                items={[
                  { label: 'Status', value: <StatusIndicator state={campaign.status} /> },
                  { label: 'Traffic source', value: campaign.trafficSource.name },
                  { label: 'Media buyer', value: campaign.assignedUser.name },
                  { label: 'Country', value: campaign.countryCode },
                  { label: 'Vertical', value: campaign.vertical },
                  { label: 'Daily budget', value: formatMoney(campaign.dailyBudget) },
                  { label: 'Created', value: formatDate(campaign.createdAt) },
                ]}
              />
            )}
          </Panel>
        </PanelCell>

        <PanelCell>
          <Panel label="03" title="Conversions by day">
            {chart.data?.length === 0 && noStatistics}
            {chart.data?.length > 0 && (
              <TrendChart
                points={chart.data.map((day) => ({
                  date: day.date,
                  current: day.conversions,
                }))}
                format={formatInteger}
              />
            )}
          </Panel>
        </PanelCell>

        <PanelCell>
          <Panel label="04" title="Daily statistics">
            <DataTable
              caption="Statistics of the campaign by day"
              columns={STATISTICS_COLUMNS}
              rows={statistics.data}
              isLoading={statistics.isLoading}
              emptyState={noStatistics}
              maxHeight="26rem"
              renderActions={(row) =>
                row.dataSource === 'manual' && (
                  <IconButton
                    icon={Pencil}
                    label={`Edit statistics for ${formatDate(row.date)}`}
                    onClick={() => setModal({ type: 'statistics', row })}
                  />
                )
              }
            />
          </Panel>
        </PanelCell>

        <PanelCell span={6}>
          <NotesPanel label="05" campaignId={id} />
        </PanelCell>
        <PanelCell span={6}>
          <Panel label="06" title="Activity">
            <ActivityList items={activity?.data ?? []} />
            {activity?.data.length === 0 && (
              <EmptyState label="0 records" title="Nothing has changed yet">
                Edits, status changes and notes will appear here.
              </EmptyState>
            )}
          </Panel>
        </PanelCell>
      </PanelGrid>

      {modal?.type === 'campaign' && (
        <CampaignFormModal
          campaign={campaign}
          options={options}
          onSaved={handleSaved}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'statistics' && (
        <StatisticsModal
          campaignId={id}
          row={modal.row}
          onSaved={handleSaved}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}
