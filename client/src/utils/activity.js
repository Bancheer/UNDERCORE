import { formatCampaignId, formatDate } from './format.js';

/** { status: "paused" } -> "New status: paused". Every action has its own details. */
export function formatActivityDetails({ fields, status, copyOf, date, assignedTo }) {
  if (fields) return `Changed: ${fields.join(', ')}`;
  if (status) return `New status: ${status}`;
  if (copyOf) return `Copy of ${formatCampaignId(copyOf)}`;
  if (date) return `Day: ${formatDate(date)}`;
  if (assignedTo) return `New media buyer: ${assignedTo}`;
  return '';
}
