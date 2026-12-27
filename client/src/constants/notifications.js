/** The same names as in the table notifications. */
export const NOTIFICATION_TYPES = [
  { value: 'negative_profit', label: 'Negative profit' },
  { value: 'budget_exceeded', label: 'Budget exceeded' },
  { value: 'low_roi', label: 'Low ROI' },
  { value: 'sync_failed', label: 'Synchronization failed' },
  { value: 'sync_completed', label: 'Synchronization works again' },
  { value: 'campaign_assigned', label: 'New campaigns' },
];

/** Where a click on a notification leads. */
export function getNotificationLink({ type, campaignId }) {
  if (campaignId) {
    return `/campaigns/${campaignId}`;
  }
  return type === 'campaign_assigned' ? '/campaigns' : '/integrations';
}
