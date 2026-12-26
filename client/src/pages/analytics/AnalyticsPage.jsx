import { useState } from 'react';
import { DateRangePicker } from '../../components/DateRangePicker.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { ProfitBars } from '../../components/ProfitBars.jsx';
import { SkeletonLoader } from '../../components/SkeletonLoader.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { TrendChart } from '../../components/TrendChart.jsx';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import { getReport, getTrend } from '../../services/dashboardService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import {
  formatDateRange,
  formatInteger,
  formatMoney,
  formatPercent,
} from '../../utils/format.js';
import styles from './AnalyticsPage.module.css';

const METRICS = [
  { value: 'profit', label: 'Profit', format: formatMoney },
  { value: 'roi', label: 'ROI', format: formatPercent },
  { value: 'spend', label: 'Spend', format: formatMoney },
  { value: 'conversions', label: 'Conversions', format: formatInteger },
  { value: 'cpa', label: 'CPA', format: formatMoney },
];
const BREAKDOWNS = [
  { label: '02', title: 'Profit by country', groupBy: 'country' },
  { label: '03', title: 'Profit by vertical', groupBy: 'vertical' },
  { label: '04', title: 'Profit by media buyer', groupBy: 'buyer' },
  // Sorted by the number of the day: 0 is Sunday, 6 is Saturday.
  { label: '05', title: 'Profit by day of week', groupBy: 'weekday', sort: 'id' },
];

/** null stays null: the chart shows a gap where a ratio is undefined. */
function toNumber(value) {
  return value === null || value === undefined ? null : Number(value);
}

export function AnalyticsPage() {
  const [filters, setFilters] = useQueryFilters(DEFAULT_RANGE_FILTERS);
  const [metricKey, setMetricKey] = useState('profit');
  const range = resolveDateRange(filters);
  const { data: trend, error } = useRequest(getTrend, range);
  const metric = METRICS.find((item) => item.value === metricKey);

  return (
    <>
      <PageHeader label="03 // Trend analysis" title="Analytics">
        <DateRangePicker value={filters} onChange={setFilters} />
      </PageHeader>

      <PanelGrid>
        <PanelCell>
          <Panel
            label="01"
            title="Current and previous period"
            actions={
              <Tabs
                label="Indicator"
                options={METRICS}
                value={metricKey}
                onChange={setMetricKey}
              />
            }
          >
            {error && <LoadError error={error} />}
            {!error && !trend && <SkeletonLoader height="16rem" />}
            {trend?.days.length === 0 && (
              <EmptyState label="0 records" title="No statistics for this period">
                Select another period.
              </EmptyState>
            )}
            {trend?.days.length > 0 && (
              <>
                <TrendChart
                  format={metric.format}
                  hasPrevious={trend.previousRange !== null}
                  points={trend.days.map((day) => ({
                    date: day.date,
                    current: toNumber(day.current[metricKey]),
                    previous: toNumber(day.previous?.[metricKey]),
                  }))}
                />
                <p className={styles.legend}>
                  <span className={styles.current}>{formatDateRange(range)}</span>
                  {trend.previousRange ? (
                    <span className={styles.previous}>
                      {formatDateRange(trend.previousRange)}
                    </span>
                  ) : (
                    <span>The previous period is outside the 90 days of history</span>
                  )}
                </p>
              </>
            )}
          </Panel>
        </PanelCell>
        {BREAKDOWNS.map((breakdown) => (
          <PanelCell key={breakdown.groupBy} span={6}>
            <Breakdown range={range} {...breakdown} />
          </PanelCell>
        ))}
      </PanelGrid>
    </>
  );
}

function Breakdown({ range, label, title, groupBy, sort = 'profit' }) {
  const { data, error } = useRequest(getReport, {
    ...range,
    groupBy,
    sort,
    order: sort === 'id' ? 'asc' : 'desc',
  });

  return (
    <Panel label={label} title={title}>
      {error ? <LoadError error={error} /> : <ProfitBars rows={data?.rows} />}
      {data?.rows.length === 0 && (
        <EmptyState label="0 records" title="No statistics for this period">
          Select another period.
        </EmptyState>
      )}
    </Panel>
  );
}
