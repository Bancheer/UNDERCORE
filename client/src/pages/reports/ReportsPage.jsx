import { Columns3, Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { ChartPanel } from '../../components/ChartPanel.jsx';
import { Checkbox } from '../../components/Checkbox.jsx';
import { DataTable } from '../../components/DataTable.jsx';
import { DateRangePicker } from '../../components/DateRangePicker.jsx';
import { Dropdown } from '../../components/Dropdown.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FilterBar } from '../../components/FilterBar.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { ProfitBars } from '../../components/ProfitBars.jsx';
import { Select } from '../../components/Select.jsx';
import { CAMPAIGN_STATUSES, COUNTRIES, VERTICALS } from '../../constants/campaigns.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import { getFilterOptions } from '../../services/campaignService.js';
import { exportReport, getReport } from '../../services/dashboardService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import { downloadFile } from '../../utils/downloadFile.js';
import { formatDate } from '../../utils/format.js';
import { changeColumn, METRIC_COLUMNS, textColumn } from '../shared/metricColumns.jsx';
import styles from './ReportsPage.module.css';

const GROUPS = [
  { value: 'campaign', label: 'Campaign' },
  { value: 'source', label: 'Traffic source' },
  { value: 'country', label: 'Country' },
  { value: 'vertical', label: 'Vertical' },
  { value: 'buyer', label: 'Media buyer' },
  { value: 'day', label: 'Day', isTime: true },
  { value: 'week', label: 'Week', isTime: true },
  { value: 'month', label: 'Month', isTime: true },
];
const METRICS = [
  METRIC_COLUMNS.campaigns,
  METRIC_COLUMNS.spend,
  changeColumn('spendChange', 'Spend change', false),
  METRIC_COLUMNS.revenue,
  changeColumn('revenueChange', 'Revenue change', true),
  METRIC_COLUMNS.profit,
  changeColumn('profitChange', 'Profit change', true),
  METRIC_COLUMNS.roi,
  METRIC_COLUMNS.impressions,
  METRIC_COLUMNS.clicks,
  METRIC_COLUMNS.conversions,
  METRIC_COLUMNS.conversionRate,
  METRIC_COLUMNS.ctr,
  METRIC_COLUMNS.cpa,
  METRIC_COLUMNS.cpc,
];
const INITIALLY_HIDDEN = ['impressions', 'ctr', 'spendChange', 'revenueChange'];
const EMPTY_FILTERS = {
  sourceId: '',
  country: '',
  vertical: '',
  userId: '',
  status: '',
};
const DEFAULT_FILTERS = {
  ...EMPTY_FILTERS,
  ...DEFAULT_RANGE_FILTERS,
  groupBy: 'source',
  sort: '',
  order: '',
};
const CHART_ROWS = 10;

export function ReportsPage() {
  const [filters, setFilters] = useQueryFilters(DEFAULT_FILTERS);
  const [hiddenKeys, setHiddenKeys] = useState(INITIALLY_HIDDEN);
  const notify = useNotify();

  const group = GROUPS.find((item) => item.value === filters.groupBy) ?? GROUPS[1];
  const range = resolveDateRange(filters);
  // Periods read best from the newest one, everything else from the biggest profit.
  const sort = {
    key: filters.sort || (group.isTime ? 'name' : 'profit'),
    order: filters.order || 'desc',
  };
  const { sourceId, country, vertical, userId, status } = filters;
  const query = {
    ...range,
    ...{ sourceId, country, vertical, userId, status },
    groupBy: group.value,
    // The number of a period sorts better than its name
    sort: group.isTime && sort.key === 'name' ? 'id' : sort.key,
    order: sort.order,
  };
  const { data: report, error, isLoading } = useRequest(getReport, query);
  const { data: options } = useRequest(getFilterOptions);
  // While a new grouping is loading, "report" still holds rows of the old one.
  const data = report?.groupBy === group.value ? report : null;

  const nameColumn = {
    ...textColumn('name', group.label),
    render: (row) => (group.value === 'day' ? formatDate(row.name) : row.name),
  };
  // A period has no pair in the previous period, so there is nothing to compare.
  const available = METRICS.filter(
    (column) => !group.isTime || !column.key.endsWith('Change'),
  );
  const columns = [
    nameColumn,
    ...available.filter((column) => !hiddenKeys.includes(column.key)),
  ];
  const hasFilters = Object.keys(EMPTY_FILTERS).some((name) => filters[name] !== '');
  const isEmpty = data?.rows.length === 0;

  function toggleColumn(key) {
    setHiddenKeys((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  /** The file has the same rows, order and visible columns as the table. */
  async function handleExport() {
    const visibleKeys = columns.slice(1).map((column) => column.key);
    try {
      const file = await exportReport({ ...query, columns: visibleKeys });
      downloadFile(`undercore-report-${group.value}_${range.from}_${range.to}.csv`, file);
      notify('The file is saved');
    } catch (exportError) {
      notify(exportError.message, 'error');
    }
  }

  const bindFilter = (name) => ({
    value: filters[name],
    isLabelHidden: true,
    onChange: (event) => setFilters({ [name]: event.target.value }),
  });

  return (
    <>
      <PageHeader label="04 // Report builder" title="Reports">
        <DateRangePicker value={filters} onChange={setFilters} />
        <Button onClick={handleExport} disabled={!data || isEmpty}>
          <Download size={14} strokeWidth={1.5} aria-hidden="true" />
          Export CSV
        </Button>
      </PageHeader>

      <PanelGrid>
        <PanelCell>
          <FilterBar onClear={hasFilters ? () => setFilters(EMPTY_FILTERS) : undefined}>
            <Select
              label="Group by"
              options={GROUPS.map((item) => ({ ...item, label: `By ${item.label}` }))}
              value={group.value}
              onChange={(event) =>
                setFilters({ groupBy: event.target.value, sort: '', order: '' })
              }
              isLabelHidden
            />
            <Select
              label="Traffic source"
              placeholder="All sources"
              options={options?.sources ?? []}
              {...bindFilter('sourceId')}
            />
            <Select
              label="Country"
              placeholder="All countries"
              options={COUNTRIES}
              {...bindFilter('country')}
            />
            <Select
              label="Vertical"
              placeholder="All verticals"
              options={VERTICALS}
              {...bindFilter('vertical')}
            />
            <Select
              label="Media buyer"
              placeholder="All buyers"
              options={options?.buyers ?? []}
              {...bindFilter('userId')}
            />
            <Select
              label="Status"
              placeholder="All statuses"
              options={CAMPAIGN_STATUSES}
              {...bindFilter('status')}
            />
          </FilterBar>
        </PanelCell>

        <PanelCell>
          {error && <LoadError error={error} />}
          {!error && !isEmpty && group.isTime && (
            <ChartPanel
              label="01"
              title="Dynamics"
              days={data?.rows
                .map((row) => ({
                  ...row,
                  date: row.id,
                  name: group.value === 'day' ? undefined : row.name,
                }))
                .toSorted((a, b) => a.date.localeCompare(b.date))}
            />
          )}
          {!error && !isEmpty && !group.isTime && (
            <Panel label="01" title={`Profit, top ${CHART_ROWS} rows of the table`}>
              <ProfitBars rows={data?.rows.slice(0, CHART_ROWS)} />
            </Panel>
          )}
        </PanelCell>

        {!error && (
          <PanelCell>
            <Panel
              label="02"
              title={`Report by ${group.label.toLowerCase()}`}
              actions={
                <Dropdown
                  label="Columns"
                  align="end"
                  renderTrigger={(triggerProps) => (
                    <Button variant="secondary" {...triggerProps}>
                      <Columns3 size={14} strokeWidth={1.5} aria-hidden="true" />
                      Columns
                    </Button>
                  )}
                >
                  {() => (
                    <div className={styles.columns}>
                      {available.map((column) => (
                        <Checkbox
                          key={column.key}
                          label={column.label}
                          checked={!hiddenKeys.includes(column.key)}
                          onChange={() => toggleColumn(column.key)}
                        />
                      ))}
                    </div>
                  )}
                </Dropdown>
              }
            >
              <DataTable
                caption={`Report by ${group.label.toLowerCase()}`}
                columns={columns}
                rows={data?.rows}
                totals={data?.totals}
                isLoading={isLoading}
                skeletonRowCount={6}
                maxHeight="36rem"
                sort={sort}
                onSort={({ key, order }) => setFilters({ sort: key, order })}
                emptyState={
                  <EmptyState label="0 records" title="No statistics match">
                    Select another period or change the filters.
                  </EmptyState>
                }
              />
            </Panel>
          </PanelCell>
        )}
      </PanelGrid>
    </>
  );
}
