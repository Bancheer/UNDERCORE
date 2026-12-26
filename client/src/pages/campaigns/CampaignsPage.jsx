import {
  Archive,
  Copy,
  Download,
  Ellipsis,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { ConfirmModal } from '../../components/ConfirmModal.jsx';
import { DataTable } from '../../components/DataTable.jsx';
import { DateRangePicker } from '../../components/DateRangePicker.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FilterBar } from '../../components/FilterBar.jsx';
import { IconButton } from '../../components/IconButton.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { Menu } from '../../components/Menu.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Select } from '../../components/Select.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { CAMPAIGN_STATUSES, COUNTRIES, VERTICALS } from '../../constants/campaigns.js';
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import {
  archiveCampaigns,
  duplicateCampaign,
  getFilterOptions,
  listCampaigns,
  restoreCampaign,
  setCampaignStatus,
} from '../../services/campaignService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import { CAMPAIGN_COLUMNS } from './campaignColumns.jsx';
import { CampaignFormModal } from './CampaignFormModal.jsx';
import styles from './CampaignsPage.module.css';
import { DebouncedSearch } from './DebouncedSearch.jsx';
import { exportCampaigns } from './exportCampaigns.js';

const PAGE_SIZE = 20;
const EMPTY_FILTERS = {
  search: '',
  status: '',
  sourceId: '',
  country: '',
  vertical: '',
  userId: '',
};
const DEFAULT_FILTERS = {
  ...EMPTY_FILTERS,
  ...DEFAULT_RANGE_FILTERS,
  sort: 'spend',
  order: 'desc',
  page: '1',
};
const NO_OPTIONS = { sources: [], buyers: [] };

export function CampaignsPage() {
  const [filters, setFilters] = useQueryFilters(DEFAULT_FILTERS);
  const [selectedIds, setSelectedIds] = useState(new Set());
  // Which window is open: { type: "form", campaign } or { type: "archive", campaigns }
  const [modal, setModal] = useState(null);
  const { refresh } = useDataRefresh();
  const notify = useNotify();

  const query = {
    ...filters,
    ...resolveDateRange(filters),
    page: Math.max(1, Number.parseInt(filters.page, 10) || 1),
    limit: PAGE_SIZE,
  };
  const { data: result, error, isLoading } = useRequest(listCampaigns, query);
  const { data: options } = useRequest(getFilterOptions);

  const hasFilters = Object.keys(EMPTY_FILTERS).some((name) => filters[name] !== '');

  /** A changed filter gives another list, so the old page and selection lose sense. */
  function changeFilters(changes) {
    setSelectedIds(new Set());
    setFilters({ page: '1', ...changes });
  }

  function clearFilters() {
    changeFilters(EMPTY_FILTERS);
  }

  /** Runs a change on the "server", then reloads the data and reports the result. */
  async function runAction(action, successMessage) {
    try {
      await action();
      notify(successMessage);
      refresh();
    } catch (actionError) {
      notify(actionError.message, 'error');
    }
  }

  function handleSaved(message) {
    setModal(null);
    notify(message);
    refresh();
  }

  function handleArchive() {
    const { campaigns } = modal;
    setModal(null);
    setSelectedIds(new Set());
    runAction(
      () => archiveCampaigns(campaigns.map((campaign) => campaign.id)),
      campaigns.length === 1
        ? `Archived: ${campaigns[0].name}`
        : `Archived campaigns: ${campaigns.length}`,
    );
  }

  async function handleExport() {
    try {
      const count = await exportCampaigns(query);
      notify(`Exported campaigns: ${count}`);
    } catch (exportError) {
      notify(exportError.message, 'error');
    }
  }

  function getRowActions(campaign) {
    if (campaign.status === 'archived') {
      return [
        {
          label: 'Restore as paused',
          icon: RotateCcw,
          onSelect: () =>
            runAction(() => restoreCampaign(campaign.id), `Restored: ${campaign.name}`),
        },
      ];
    }

    const isActive = campaign.status === 'active';
    return [
      {
        label: 'Edit',
        icon: Pencil,
        onSelect: () => setModal({ type: 'form', campaign }),
      },
      {
        label: isActive ? 'Pause' : 'Activate',
        icon: isActive ? Pause : Play,
        onSelect: () =>
          runAction(
            () => setCampaignStatus(campaign.id, isActive ? 'paused' : 'active'),
            `${isActive ? 'Paused' : 'Activated'}: ${campaign.name}`,
          ),
      },
      {
        label: 'Duplicate',
        icon: Copy,
        onSelect: () =>
          runAction(
            () => duplicateCampaign(campaign.id),
            `Created a draft copy: ${campaign.name}`,
          ),
      },
      {
        label: 'Archive',
        icon: Archive,
        isDanger: true,
        onSelect: () => setModal({ type: 'archive', campaigns: [campaign] }),
      },
    ];
  }

  const selectedCampaigns = (result?.data ?? []).filter(
    (campaign) => selectedIds.has(campaign.id) && campaign.status !== 'archived',
  );

  return (
    <>
      <PageHeader label="02 // Campaign control" title="Campaigns">
        <DateRangePicker value={filters} onChange={changeFilters} />
        <Button variant="secondary" onClick={handleExport} disabled={!result}>
          <Download size={14} strokeWidth={1.5} aria-hidden="true" />
          Export CSV
        </Button>
        <Button onClick={() => setModal({ type: 'form' })} disabled={!options}>
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          Create campaign
        </Button>
      </PageHeader>

      <section className={styles.panel} aria-label="Campaign list">
        <div className={styles.tabs}>
          <Tabs
            label="Status"
            value={filters.status}
            onChange={(status) => changeFilters({ status })}
            options={[
              { value: '', label: 'All', count: result?.meta.statusCounts.all ?? 0 },
              ...CAMPAIGN_STATUSES.map((status) => ({
                ...status,
                count: result?.meta.statusCounts[status.value] ?? 0,
              })),
            ]}
          />
        </div>

        <FilterBar onClear={hasFilters ? clearFilters : undefined}>
          <DebouncedSearch
            label="Search by name or ID"
            placeholder="Name or ID"
            value={filters.search}
            onChange={(search) => changeFilters({ search })}
          />
          <Select
            label="Traffic source"
            isLabelHidden
            placeholder="All sources"
            options={(options ?? NO_OPTIONS).sources}
            value={filters.sourceId}
            onChange={(event) => changeFilters({ sourceId: event.target.value })}
          />
          <Select
            label="Country"
            isLabelHidden
            placeholder="All countries"
            options={COUNTRIES}
            value={filters.country}
            onChange={(event) => changeFilters({ country: event.target.value })}
          />
          <Select
            label="Vertical"
            isLabelHidden
            placeholder="All verticals"
            options={VERTICALS}
            value={filters.vertical}
            onChange={(event) => changeFilters({ vertical: event.target.value })}
          />
          <Select
            label="Media buyer"
            isLabelHidden
            placeholder="All buyers"
            options={(options ?? NO_OPTIONS).buyers}
            value={filters.userId}
            onChange={(event) => changeFilters({ userId: event.target.value })}
          />
        </FilterBar>

        {selectedIds.size > 0 && (
          <div className={styles.selection} role="status">
            <span>Selected: {selectedIds.size}</span>
            <Button
              variant="danger"
              disabled={selectedCampaigns.length === 0}
              onClick={() => setModal({ type: 'archive', campaigns: selectedCampaigns })}
            >
              Archive selected
            </Button>
            <Button variant="secondary" onClick={() => setSelectedIds(new Set())}>
              Clear selection
            </Button>
          </div>
        )}

        {error ? (
          <LoadError error={error} />
        ) : (
          <div className={styles.table}>
            <DataTable
              caption="Campaigns with statistics for the selected period"
              columns={CAMPAIGN_COLUMNS}
              rows={result?.data}
              isLoading={isLoading}
              skeletonRowCount={PAGE_SIZE}
              sort={{ key: filters.sort, order: filters.order }}
              onSort={({ key, order }) => changeFilters({ sort: key, order })}
              selection={{
                ids: selectedIds,
                onChange: setSelectedIds,
                getLabel: (campaign) => campaign.name,
              }}
              renderActions={(campaign) => (
                <Menu
                  label={`Actions for ${campaign.name}`}
                  items={getRowActions(campaign)}
                  renderTrigger={(triggerProps) => (
                    <IconButton
                      icon={Ellipsis}
                      label={`Actions: ${campaign.name}`}
                      {...triggerProps}
                    />
                  )}
                />
              )}
              emptyState={
                <EmptyState
                  label="0 campaigns"
                  title="No campaigns match these filters"
                  action={
                    hasFilters && (
                      <Button variant="secondary" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    )
                  }
                >
                  Change the filters or the search text to see campaigns.
                </EmptyState>
              }
            />
          </div>
        )}

        {result && (
          <Pagination
            page={result.meta.page}
            limit={PAGE_SIZE}
            total={result.meta.total}
            onChange={(page) => changeFilters({ page: String(page) })}
          />
        )}
      </section>

      {modal?.type === 'form' && (
        <CampaignFormModal
          campaign={modal.campaign}
          options={options}
          onSaved={handleSaved}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'archive' && (
        <ConfirmModal
          title={
            modal.campaigns.length === 1
              ? 'Archive campaign'
              : `Archive ${modal.campaigns.length} campaigns`
          }
          confirmLabel="Archive"
          onConfirm={handleArchive}
          onClose={() => setModal(null)}
        >
          {modal.campaigns.length === 1 && <strong>{modal.campaigns[0].name}. </strong>}
          Statistics stay in reports. You can restore an archived campaign later. Nothing
          changes in the advertising account.
        </ConfirmModal>
      )}
    </>
  );
}
