import { explainError } from '../services/apiClient.js';
import { useDataRefresh } from './useDataRefresh.js';
import { useNotify } from './useNotify.js';

/**
 * Returns runAction(action, message): performs a change on the server, then reloads
 * the data on the page and reports the result in a notification.
 */
export function useAction() {
  const { refresh } = useDataRefresh();
  const notify = useNotify();

  return async function runAction(action, message) {
    try {
      await action();
      notify(message);
      refresh();
    } catch (error) {
      notify(explainError(error), 'error');
    }
  };
}
