import { useEffect, useState } from 'react';
import { useDataRefresh } from './useDataRefresh.js';

const NOTHING_LOADED = { key: null, data: null, error: null };

/**
 * Loads data and loads it again when params change or the user presses Refresh.
 *
 * request: a function from services/. It must be declared outside the component,
 *          otherwise every render would create a new function and a new request.
 * params:  a plain object, it is compared by its JSON text.
 *
 * While new data is loading, "data" still holds the previous answer. The page uses
 * it to avoid flashing a skeleton after every change of a filter.
 */
export function useRequest(request, params = {}) {
  const { version } = useDataRefresh();
  const [result, setResult] = useState(NOTHING_LOADED);
  const key = JSON.stringify([version, params]);

  useEffect(() => {
    // A slow old answer must not replace a newer one.
    let isOutdated = false;

    async function load() {
      try {
        const [, currentParams] = JSON.parse(key);
        const data = await request(currentParams);
        if (!isOutdated) {
          setResult({ key, data, error: null });
        }
      } catch (error) {
        if (!isOutdated) {
          setResult({ key, data: null, error });
        }
      }
    }

    load();

    return () => {
      isOutdated = true;
    };
  }, [request, key]);

  const isLoading = result.key !== key;

  return { data: result.data, error: isLoading ? null : result.error, isLoading };
}
