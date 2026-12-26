import { useEffect, useState } from 'react';
import { getSystemStatus } from '../services/systemService.js';

/** Loads the system status on mount and again every time refresh() is called. */
export function useSystemStatus() {
  const [status, setStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [requestNumber, setRequestNumber] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadStatus() {
      try {
        const nextStatus = await getSystemStatus({ signal: controller.signal });
        setStatus(nextStatus);
        setIsLoading(false);
      } catch (error) {
        // The page was closed or a newer request replaced this one.
        if (!controller.signal.aborted) {
          throw error;
        }
      }
    }

    loadStatus();

    return () => controller.abort();
  }, [requestNumber]);

  function refresh() {
    setIsLoading(true);
    setRequestNumber((current) => current + 1);
  }

  return { status, isLoading, refresh };
}
