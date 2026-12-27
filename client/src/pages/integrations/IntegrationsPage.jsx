import { Link2, PlugZap, RefreshCw, Settings2 } from 'lucide-react';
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
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useRequest } from '../../hooks/useRequest.js';
import { PROVIDERS } from '../../constants/integrations.js';
import {
  listIntegrations,
  syncIntegration,
  testIntegration,
} from '../../services/adminService.js';
import { formatDateTime, formatInteger } from '../../utils/format.js';
import { numberColumn, textColumn } from '../shared/metricColumns.jsx';
import { IntegrationFormModal } from './IntegrationFormModal.jsx';
import styles from './IntegrationsPage.module.css';
import { LinksModal } from './LinksModal.jsx';
import { getIntervalLabel } from './syncIntervals.js';

const LOG_COLUMNS = [
  { key: 'startedAt', label: 'Started', render: (row) => formatDateTime(row.startedAt) },
  {
    key: 'status',
    label: 'Result',
    render: (row) => <StatusIndicator state={row.status} />,
  },
  textColumn('integrationName', 'Integration'),
  textColumn('trigger', 'Trigger', (row) =>
    row.trigger === 'manual' ? (row.startedBy ?? 'Manual') : 'Schedule',
  ),
  numberColumn('recordsProcessed', 'Records', formatInteger),
  textColumn('errorMessage', 'Message', (row) => row.errorMessage ?? '—'),
];

function getDetails({ provider, isEnabled, config, ...integration }) {
  const { connectionStatus, lastCheckedAt, lastSync, syncIntervalMinutes } = integration;
  const connection = {
    label: 'Connection',
    value: <StatusIndicator state={connectionStatus} />,
  };

  if (provider === 'telegram') {
    return [
      connection,
      { label: 'Last check', value: formatDateTime(lastCheckedAt) },
      { label: 'Chat ID', value: config.chatId || 'Not set' },
      { label: 'Messages', value: isEnabled ? 'On' : 'Off' },
    ];
  }
  return [
    connection,
    { label: 'Last sync', value: formatDateTime(lastSync?.startedAt) },
    {
      label: 'Last result',
      value: lastSync ? <StatusIndicator state={lastSync.status} /> : '—',
    },
    {
      label: 'Schedule',
      value: isEnabled ? getIntervalLabel(syncIntervalMinutes) : 'Off',
    },
  ];
}

export function IntegrationsPage() {
  const { data: integrations, error, isLoading } = useRequest(listIntegrations);
  const [configured, setConfigured] = useState(null);
  const [linkedId, setLinkedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const { refresh } = useDataRefresh();
  const notify = useNotify();

  const logs = integrations
    ?.flatMap((integration) =>
      integration.logs.map((log) => ({
        ...log,
        integrationName: PROVIDERS[integration.provider].name,
      })),
    )
    .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt));

  /** A failure is a result too: it changes the status and the history on this page. */
  async function runRequest(id, request, getMessage) {
    setBusyId(id);
    try {
      notify(getMessage(await request(id)));
    } catch (requestError) {
      notify(requestError.message, 'error');
    }
    setBusyId(null);
    refresh();
  }

  return (
    <>
      <PageHeader label="06 // External systems" title="Integrations" />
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
            <Panel label={`0${index + 1}`} title={PROVIDERS[integration.provider].name}>
              <p className={styles.description}>
                {PROVIDERS[integration.provider].description}
              </p>
              <DetailList items={getDetails(integration)} />
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  disabled={busyId !== null}
                  onClick={() =>
                    runRequest(integration.id, testIntegration, () =>
                      integration.provider === 'telegram'
                        ? 'A test message is sent'
                        : 'The connection works',
                    )
                  }
                >
                  <PlugZap size={14} strokeWidth={1.5} aria-hidden="true" />
                  {integration.provider === 'telegram' ? 'Send test' : 'Test'}
                </Button>
                {integration.provider !== 'telegram' && (
                  <>
                    <Button
                      disabled={busyId !== null}
                      onClick={() =>
                        runRequest(
                          integration.id,
                          syncIntegration,
                          (run) => `Synchronized: ${run.recordsProcessed} records`,
                        )
                      }
                    >
                      <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" />
                      Sync now
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => setLinkedId(integration.id)}
                    >
                      <Link2 size={14} strokeWidth={1.5} aria-hidden="true" />
                      Campaigns
                    </Button>
                  </>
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
                    Records appear after the first synchronization.
                  </EmptyState>
                }
              />
            </Panel>
          </PanelCell>
        )}
      </PanelGrid>

      {linkedId !== null && (
        <LinksModal
          integration={integrations.find((item) => item.id === linkedId)}
          onClose={() => setLinkedId(null)}
        />
      )}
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
