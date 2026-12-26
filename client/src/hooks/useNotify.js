import { use } from 'react';
import { NotificationContext } from '../context/NotificationContext.js';

/** Returns notify(message, tone). tone: "success" (default) or "error". */
export function useNotify() {
  const notify = use(NotificationContext);

  if (notify === null) {
    throw new Error('useNotify must be used inside NotificationProvider');
  }

  return notify;
}
