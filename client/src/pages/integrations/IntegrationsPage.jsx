import { Plug, RefreshCw, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { DataTable } from '../../components/DataTable.jsx';
import { DetailList } from '../../components/DetailList.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Panel } from '../../components/Panel.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { SkeletonLoader } from '../../components/SkeletonLoader.jsx';
import { StatusIndicator } from '../../components/StatusIndicator.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useRequest } from '../../hooks/useRequest.js';
import {
  listIntegrations,
  syncIntegration,
  testIntegration,
} from '../../services/adminService.js';
import { formatDateTime, formatInteger } from '../../utils/format.js';
import { numberColumn, textColumn } from '../shared/metricColumns.jsx';
import { IntegrationFormModal } from './IntegrationFormModal.jsx';
import styles from './IntegrationsPage.module.css';
import { SYNC_INTERVALS } from './syncIntervals.js';

const LOG_COLUMNS = [
  { key: 'startedAt', label: 'Started', render: (row) => formatDateTime(row.startedAt) },
  {
    key: 'status',
    label: 'Result',
    render: (row) => <StatusIndicator state={row.status} />,
  },
  textColumn('integrationName', 'Integration'),
  textColumn('trigger', 'Trigger', (row) =>
    row.trigger === 'manual' ? 'Manual' : 'Schedule',
  ),
  numberColumn('records', 'Records', formatInteger),
  textColumn('message', 'Message', (row) => row.message || '—'),
];

function getDetails({ state, config, logs }) {
  const lastLog = logs[0];
  const interval = SYNC_INTERVALS.find((item) => item.value === config.interval);

  return [
    { label: 'Connection', value: <StatusIndicator state={state} /> },
    { label: 'Last sync', value: formatDateTime(lastLog?.startedAt) },
    {
      label: 'Last result',
      value: lastLog ? <StatusIndicator state={lastLog.status} /> : '—',
    },
    ...(interval ? [{ label: 'Frequency', value: interval.label }] : []),
    ...('address' in config
      ? [{ label: 'Address', value: config.address || 'Not set' }]
      : []),
    ...('chatId' in config
      ? [{ label: 'Chat ID', value: config.chatId || 'Not set' }]
      : []),
  ];
}

export function IntegrationsPage() {
  const { data: integrations, error, isLoading } = useRequest(listIntegrations);
  const [configured, setConfigured] = useState(null);
  const { refresh } = useDataRefresh();
  const notify = useNotify();
  const runAction = useAction();

  const logs = integrations
    ?.flatMap((integration) =>
      integration.logs.map((log) => ({ ...log, integrationName: integration.name })),
    )
    .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt));

  return (
    <>
      <PageHeader label="06 // External systems" title="Integrations" />
      <p className={styles.notice}>
        <strong>Demo.</strong> Buttons on this page do not contact external systems. Real
        connections are planned for phase 6.
      </p>

      <PanelGrid>
        {error && (
          <PanelCell>
            <LoadError error={error} />
          </PanelCell>
        )}
        {!error &&
          !integrations &&
          [1, 2, 3].map((index) => (
            <PanelCell key={index} span={4}>
              <SkeletonLoader height="20rem" />
            </PanelCell>
          ))}
        {integrations?.map((integration, index) => (
          <PanelCell key={integration.id} span={4}>
            <Panel label={`0${index + 1}`} title={integration.name}>
              <p className={styles.description}>{integration.description}</p>
              <DetailList items={getDetails(integration)} />
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  onClick={() =>
                    runAction(
                      () => testIntegration(integration.id),
                      `Demo check passed: ${integration.name}`,
                    )
                  }
                >
                  <Plug size={14} strokeWidth={1.5} aria-hidden="true" />
                  Test
                </Button>
                {integration.provider !== 'telegram' && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      runAction(
                        () => syncIntegration(integration.id),
                        `Demo synchronization finished: ${integration.name}`,
                      )
                    }
                  >
                    <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" />
                    Sync
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setConfigured(integration)}>
                  <Settings2 size={14} strokeWidth={1.5} aria-hidden="true" />
                  Configure
                </Button>
              </div>
            </Panel>
          </PanelCell>
        ))}
        {!error && (
          <PanelCell>
            <Panel label="04" title="Synchronization history">
              <DataTable
                caption="Synchronization history"
                columns={LOG_COLUMNS}
                rows={logs}
                isLoading={isLoading}
                skeletonRowCount={6}
                emptyState={
                  <EmptyState label="0 records" title="Nothing was synchronized yet">
                    Press Sync to add the first record.
                  </EmptyState>
                }
              />
            </Panel>
          </PanelCell>
        )}
      </PanelGrid>

      {configured && (
        <IntegrationFormModal
          integration={configured}
          onClose={() => setConfigured(null)}
          onSaved={(message) => {
            setConfigured(null);
            notify(message);
            refresh();
          }}
        />
      )}
    </>
  );
}
