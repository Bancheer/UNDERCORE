import { Link } from 'react-router';
import { DataTable } from '../../components/DataTable.jsx';
import { DebouncedSearch } from '../../components/DebouncedSearch.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FilterBar } from '../../components/FilterBar.jsx';
import { Input } from '../../components/Input.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { Select } from '../../components/Select.jsx';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import { getUserOptions, listActivity } from '../../services/adminService.js';
import { formatActivityDetails } from '../../utils/activity.js';
import { FIRST_DAY } from '../../utils/dateRange.js';
import { getToday } from '../../utils/dates.js';
import { formatDateTime } from '../../utils/format.js';
import { parsePage } from '../../utils/parsePage.js';

const PAGE_SIZE = 20;
const EMPTY_FILTERS = { search: '', userId: '', entityType: '', from: '', to: '' };
const ENTITY_TYPES = [
  { value: 'campaign', label: 'Campaign' },
  { value: 'source', label: 'Source' },
  { value: 'user', label: 'User' },
  { value: 'integration', label: 'Integration' },
  { value: 'settings', label: 'Settings' },
];
const COLUMNS = [
  { key: 'createdAt', label: 'Time', render: (row) => formatDateTime(row.createdAt) },
  { key: 'user', label: 'User', render: (row) => row.user?.name ?? 'System' },
  { key: 'action', label: 'Action', render: (row) => row.action },
  {
    key: 'entityType',
    label: 'Type',
    render: (row) =>
      ENTITY_TYPES.find((type) => type.value === row.entityType)?.label ?? row.entityType,
  },
  {
    key: 'entityName',
    label: 'Object',
    render: (row) =>
      row.entityType === 'campaign' ? (
        <Link to={`/campaigns/${row.entityId}`}>{row.entityName}</Link>
      ) : (
        row.entityName
      ),
  },
  {
    key: 'details',
    label: 'Details',
    render: (row) => formatActivityDetails(row.details) || '—',
  },
];

/** While a year is being typed, the field holds a day such as 0202-01-01. Wait for the rest. */
function getFinishedDay(day) {
  return day >= FIRST_DAY ? day : '';
}

export function ActivityPage() {
  const [filters, setFilters] = useQueryFilters({ ...EMPTY_FILTERS, page: '1' });
  const {
    data: result,
    error,
    isLoading,
  } = useRequest(listActivity, {
    ...filters,
    from: getFinishedDay(filters.from),
    to: getFinishedDay(filters.to),
    page: parsePage(filters.page),
    limit: PAGE_SIZE,
  });
  const { data: users } = useRequest(getUserOptions);
  const hasFilters = Object.keys(EMPTY_FILTERS).some((name) => filters[name] !== '');

  function changeFilters(changes) {
    setFilters({ page: '1', ...changes });
  }

  return (
    <>
      <PageHeader label="09 // Change history" title="Activity Logs" />
      <PanelGrid>
        <PanelCell>
          <FilterBar
            onClear={hasFilters ? () => changeFilters(EMPTY_FILTERS) : undefined}
          >
            <DebouncedSearch
              label="Search by object"
              placeholder="Object name"
              value={filters.search}
              onChange={(search) => changeFilters({ search })}
            />
            <Select
              label="User"
              isLabelHidden
              placeholder="All users"
              options={users ?? []}
              value={filters.userId}
              onChange={(event) => changeFilters({ userId: event.target.value })}
            />
            <Select
              label="Type"
              isLabelHidden
              placeholder="All types"
              options={ENTITY_TYPES}
              value={filters.entityType}
              onChange={(event) => changeFilters({ entityType: event.target.value })}
            />
            <Input
              label="From / UTC"
              type="date"
              max={getToday()}
              value={filters.from}
              onChange={(event) => changeFilters({ from: event.target.value })}
            />
            <Input
              label="To / UTC"
              type="date"
              max={getToday()}
              value={filters.to}
              onChange={(event) => changeFilters({ to: event.target.value })}
            />
          </FilterBar>
          {error ? (
            <LoadError error={error} />
          ) : (
            <DataTable
              caption="Who changed what"
              columns={COLUMNS}
              rows={result?.data}
              isLoading={isLoading}
              skeletonRowCount={PAGE_SIZE}
              emptyState={
                <EmptyState label="0 records" title="No records match">
                  Change the filters to see the history.
                </EmptyState>
              }
            />
          )}
          {result && (
            <Pagination
              page={result.meta.page}
              limit={PAGE_SIZE}
              total={result.meta.total}
              onChange={(page) => setFilters({ page: String(page) })}
            />
          )}
        </PanelCell>
      </PanelGrid>
    </>
  );
}
