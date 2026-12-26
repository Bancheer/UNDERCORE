import { useSearchParams } from 'react-router';

/**
 * Keeps filters in the address of the page. A filtered page can be reloaded,
 * bookmarked or sent to a colleague, and the Back button works.
 *
 * defaults: all filter names with their initial values, all values are strings.
 */
export function useQueryFilters(defaults) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = {};

  for (const [name, defaultValue] of Object.entries(defaults)) {
    filters[name] = searchParams.get(name) ?? defaultValue;
  }

  /** changes: only the filters that should change. */
  function setFilters(changes) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        for (const [name, value] of Object.entries(changes)) {
          // Default values are left out to keep the address short.
          if (value === defaults[name]) {
            next.delete(name);
          } else {
            next.set(name, value);
          }
        }
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  return [filters, setFilters];
}
