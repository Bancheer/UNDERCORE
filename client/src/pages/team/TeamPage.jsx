import { Ellipsis, List, Pencil, Plus, Target, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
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
import { getRoleLabel } from '../../constants/users.js';
import { useAction } from '../../hooks/useAction.js';
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import {
  assignCampaigns,
  listUsers,
  setUserActive,
} from '../../services/adminService.js';
import { DEFAULT_RANGE_FILTERS, resolveDateRange } from '../../utils/dateRange.js';
import { formatDateTime } from '../../utils/format.js';
import { sortRows } from '../../utils/sortRows.js';
import { METRIC_COLUMNS, numberColumn, textColumn } from '../shared/metricColumns.jsx';
import { AssignModal } from './AssignModal.jsx';
import { UserFormModal } from './UserFormModal.jsx';

const COLUMNS = [
  textColumn('fullName', 'User', (row) => (
    <Link to={`/team/${row.id}`}>{row.fullName}</Link>
  )),
  {
    ...textColumn('isActive', 'Status'),
    render: (row) => <StatusIndicator state={row.isActive ? 'active' : 'inactive'} />,
  },
  textColumn('role', 'Role', (row) => getRoleLabel(row.role)),
  textColumn('email', 'Email'),
  numberColumn('lastLoginAt', 'Last login', formatDateTime),
  METRIC_COLUMNS.campaigns,
  METRIC_COLUMNS.activeCampaigns,
  METRIC_COLUMNS.spend,
  METRIC_COLUMNS.revenue,
  METRIC_COLUMNS.profit,
  METRIC_COLUMNS.roi,
];

export function TeamPage() {
  const [filters, setFilters] = useQueryFilters(DEFAULT_RANGE_FILTERS);
  const [sort, setSort] = useState({ key: 'profit', order: 'desc' });
  const [modal, setModal] = useState(null);
  const { refresh } = useDataRefresh();
  const notify = useNotify();
  const runAction = useAction();
  const navigate = useNavigate();
  const { data, error, isLoading } = useRequest(listUsers, resolveDateRange(filters));

  function getRowActions(user) {
    const { isActive } = user;
    const buyerActions = [
      {
        label: 'Show campaigns',
        icon: List,
        onSelect: () => navigate(`/campaigns?userId=${user.id}`),
      },
      {
        label: 'Assign campaigns',
        icon: Target,
        onSelect: () => setModal({ type: 'assign', user }),
      },
    ];

    return [
      ...(user.role === 'media_buyer' && isActive ? buyerActions : []),
      {
        label: 'Edit',
        icon: Pencil,
        onSelect: () => setModal({ type: 'form', user }),
      },
      isActive
        ? {
            label: 'Deactivate',
            icon: UserX,
            isDanger: true,
            onSelect: () => setModal({ type: 'deactivate', user }),
          }
        : {
            label: 'Activate',
            icon: UserCheck,
            onSelect: () =>
              runAction(
                () => setUserActive(user.id, true),
                `Activated: ${user.fullName}`,
              ),
          },
    ];
  }

  return (
    <>
      <PageHeader label="07 // Access and performance" title="Team">
        <DateRangePicker value={filters} onChange={setFilters} />
        <Button onClick={() => setModal({ type: 'form' })}>
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          Create user
        </Button>
      </PageHeader>

      <PanelGrid>
        <PanelCell>
          <Panel label="01" title="Users">
            {error ? (
              <LoadError error={error} />
            ) : (
              <DataTable
                caption="Users with statistics of their campaigns"
                columns={COLUMNS}
                rows={data && sortRows(data, sort)}
                isLoading={isLoading}
                skeletonRowCount={6}
                sort={sort}
                onSort={setSort}
                renderActions={(user) => (
                  <Menu
                    label={`Actions for ${user.fullName}`}
                    items={getRowActions(user)}
                    renderTrigger={(triggerProps) => (
                      <IconButton
                        icon={Ellipsis}
                        label={`Actions: ${user.fullName}`}
                        {...triggerProps}
                      />
                    )}
                  />
                )}
                emptyState={
                  <EmptyState label="0 users" title="No users yet">
                    Create an account for the first media buyer.
                  </EmptyState>
                }
              />
            )}
          </Panel>
        </PanelCell>
      </PanelGrid>

      {modal?.type === 'form' && (
        <UserFormModal
          user={modal.user}
          onClose={() => setModal(null)}
          onSaved={(message) => {
            setModal(null);
            notify(message);
            refresh();
          }}
        />
      )}
      {modal?.type === 'assign' && (
        <AssignModal
          user={modal.user}
          onClose={() => setModal(null)}
          onAssign={(ids) => {
            setModal(null);
            runAction(
              () => assignCampaigns(modal.user.id, ids),
              `Assigned to ${modal.user.fullName}: ${ids.length}`,
            );
          }}
        />
      )}
      {modal?.type === 'deactivate' && (
        <ConfirmModal
          title="Deactivate user"
          confirmLabel="Deactivate"
          onClose={() => setModal(null)}
          onConfirm={() => {
            setModal(null);
            runAction(
              () => setUserActive(modal.user.id, false),
              `Deactivated: ${modal.user.fullName}`,
            );
          }}
        >
          <strong>{modal.user.fullName}. </strong>
          The user loses access. Campaigns and statistics stay unchanged.
        </ConfirmModal>
      )}
    </>
  );
}
