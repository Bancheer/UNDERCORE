import { Check, CheckCheck, SlidersHorizontal } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FilterBar } from '../../components/FilterBar.jsx';
import { IconButton } from '../../components/IconButton.jsx';
import { LoadError } from '../../components/LoadError.jsx';
import { NotificationValue } from '../../components/NotificationValue.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { PanelCell, PanelGrid } from '../../components/PanelGrid.jsx';
import { Select } from '../../components/Select.jsx';
import { SkeletonLoader } from '../../components/SkeletonLoader.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { NOTIFICATION_TYPES } from '../../constants/notifications.js';
import { useAction } from '../../hooks/useAction.js';
import { useDataRefresh } from '../../hooks/useDataRefresh.js';
import { useNotify } from '../../hooks/useNotify.js';
import { useQueryFilters } from '../../hooks/useQueryFilters.js';
import { useRequest } from '../../hooks/useRequest.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/adminService.js';
import { formatDateTime } from '../../utils/format.js';
import { parsePage } from '../../utils/parsePage.js';
import styles from './NotificationsPage.module.css';

const PAGE_SIZE = 15;
const DEFAULT_FILTERS = { state: '', type: '', page: '1' };

export function NotificationsPage() {
  const [filters, setFilters] = useQueryFilters(DEFAULT_FILTERS);
  const { data: result, error } = useRequest(listNotifications, {
    ...filters,
    page: parsePage(filters.page),
    limit: PAGE_SIZE,
  });
  const { refresh } = useDataRefresh();
  const notify = useNotify();
  const runAction = useAction();
  const navigate = useNavigate();
  const unread = result?.meta.unread ?? 0;

  async function markRead(id) {
    try {
      await markNotificationRead(id);
      refresh();
    } catch (markError) {
      notify(markError.message, 'error');
    }
  }

  return (
    <>
      <PageHeader label="08 // Alerts" title="Notifications">
        <Button variant="secondary" onClick={() => navigate('/settings')}>
          <SlidersHorizontal size={14} strokeWidth={1.5} aria-hidden="true" />
          Rules
        </Button>
        <Button
          disabled={unread === 0}
          onClick={() =>
            runAction(markAllNotificationsRead, 'All notifications are marked as read')
          }
        >
          <CheckCheck size={14} strokeWidth={1.5} aria-hidden="true" />
          Mark all as read
        </Button>
      </PageHeader>

      <PanelGrid>
        <PanelCell>
          <Tabs
            label="State"
            value={filters.state}
            onChange={(state) => setFilters({ state, page: '1' })}
            options={[
              { value: '', label: 'All' },
              { value: 'unread', label: 'Unread', count: unread },
            ]}
          />
          <FilterBar>
            <Select
              label="Type"
              isLabelHidden
              placeholder="All types"
              options={NOTIFICATION_TYPES}
              value={filters.type}
              onChange={(event) => setFilters({ type: event.target.value, page: '1' })}
            />
          </FilterBar>

          {error && <LoadError error={error} />}
          {!error && !result && <SkeletonLoader height="24rem" />}
          {result?.data.length === 0 && (
            <EmptyState label="0 notifications" title="Nothing needs attention">
              New alerts appear here after the daily check of campaigns.
            </EmptyState>
          )}
          <ul>
            {result?.data.map((item) => (
              <li key={item.id} className={styles.item} data-unread={!item.isRead}>
                <span className={styles.marker} aria-hidden="true" />
                <div className={styles.text}>
                  <p className={styles.title}>
                    {item.title}
                    {!item.isRead && <span className="visually-hidden">, unread</span>}
                  </p>
                  {item.campaignId ? (
                    <Link to={`/campaigns/${item.campaignId}`}>{item.message}</Link>
                  ) : (
                    <Link to="/integrations">{item.message}</Link>
                  )}
                </div>
                <span className={styles.value}>
                  <NotificationValue item={item} />
                </span>
                <span className={`tech-label ${styles.time}`}>
                  {formatDateTime(item.createdAt)}
                </span>
                <span className={styles.action}>
                  {!item.isRead && (
                    <IconButton
                      icon={Check}
                      label={`Mark as read: ${item.title}, ${item.message}`}
                      onClick={() => markRead(item.id)}
                    />
                  )}
                </span>
              </li>
            ))}
          </ul>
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
