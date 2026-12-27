import { Archive, Ellipsis, List, Pencil, Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button.jsx';
import { ConfirmModal } from '../../components/ConfirmModal.jsx';
import { DataTable } from '../../components/DataTable.jsx';
import { DateRangePicker } from '../../components/DateRangePicker.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { IconButton } from '../../components/IconButton.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { Menu } from '../../components/Menu.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { StatusIndicator } from '../../components/StatusIndicator.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import { listSources, setSourceArchived } from '../../services/adminService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import { sortRows } from '../../utils/sortRows.js';
import { METRIC_COLUMNS, textColumn } from '../shared/metricColumns.jsx';
import { SourceFormModal } from './SourceFormModal.jsx';

const COLUMNS = [
  textColumn('name', 'Source'),
  {
    ...textColumn('status', 'Status'),
    render: (row) => <StatusIndicator state={row.status} />,
  },
  METRIC_COLUMNS.campaigns,
  METRIC_COLUMNS.activeCampaigns,
  METRIC_COLUMNS.spend,
  METRIC_COLUMNS.revenue,
  METRIC_COLUMNS.profit,
  METRIC_COLUMNS.roi,
  METRIC_COLUMNS.clicks,
  METRIC_COLUMNS.conversions,
  METRIC_COLUMNS.cpa,
];

export function SourcesPage() {
  const [filters, setFilters] = useQueryFilters(DEFAULT_RANGE_FILTERS);
  const [sort, setSort] = useState({ key: 'spend', order: 'desc' });
  const [modal, setModal] = useState(null);
  const { refresh } = useDataRefresh();
  const notify = useNotify();
  const runAction = useAction();
  const navigate = useNavigate();
  const { data, error, isLoading } = useRequest(listSources, resolveDateRange(filters));

  function getRowActions(source) {
    const isArchived = source.status === 'archived';
    return [
      {
        label: 'Show campaigns',
        icon: List,
        onSelect: () => navigate(`/campaigns?sourceId=${source.id}`),
      },
      {
        label: 'Edit',
        icon: Pencil,
        onSelect: () => setModal({ type: 'form', source }),
      },
      isArchived
        ? {
            label: 'Restore',
            icon: RotateCcw,
            onSelect: () =>
              runAction(
                () => setSourceArchived(source.id, false),
                `Restored: ${source.name}`,
              ),
          }
        : {
            label: 'Archive',
            icon: Archive,
            isDanger: true,
            onSelect: () => setModal({ type: 'archive', source }),
          },
    ];
  }

  return (
    <>
      <PageHeader label="05 // Traffic channels" title="Traffic Sources">
        <DateRangePicker value={filters} onChange={setFilters} />
        <Button onClick={() => setModal({ type: 'form' })}>
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          Create source
        </Button>
      </PageHeader>

      <PanelGrid>
        <PanelCell>
          <Panel label="01" title="Source performance">
            {error ? (
              <LoadError error={error} />
            ) : (
              <DataTable
                caption="Traffic sources with statistics for the selected period"
                columns={COLUMNS}
                rows={data && sortRows(data, sort)}
                isLoading={isLoading}
                skeletonRowCount={6}
                sort={sort}
                onSort={setSort}
                renderActions={(source) => (
                  <Menu
                    label={`Actions for ${source.name}`}
                    items={getRowActions(source)}
                    renderTrigger={(triggerProps) => (
                      <IconButton
                        icon={Ellipsis}
                        label={`Actions: ${source.name}`}
                        {...triggerProps}
                      />
                    )}
                  />
                )}
                emptyState={
                  <EmptyState label="0 sources" title="No traffic sources yet">
                    Create the first source to group campaigns by it.
                  </EmptyState>
                }
              />
            )}
          </Panel>
        </PanelCell>
      </PanelGrid>

      {modal?.type === 'form' && (
        <SourceFormModal
          source={modal.source}
          onClose={() => setModal(null)}
          onSaved={(message) => {
            setModal(null);
            notify(message);
            refresh();
          }}
        />
      )}
      {modal?.type === 'archive' && (
        <ConfirmModal
          title="Archive source"
          confirmLabel="Archive"
          onClose={() => setModal(null)}
          onConfirm={() => {
            setModal(null);
            runAction(
              () => setSourceArchived(modal.source.id, true),
              `Archived: ${modal.source.name}`,
            );
          }}
        >
          <strong>{modal.source.name}. </strong>
          Its campaigns and statistics stay unchanged. You can restore the source later.
        </ConfirmModal>
      )}
    </>
  );
}
