/** These columns hold decimal strings. As text "9.00" would be bigger than "10.00". */
const MONEY_KEYS = ['spend', 'revenue', 'profit', 'cpa', 'cpc'];

function getSortValue(row, key) {
  const value = row[key] ?? null;
  return value !== null && MONEY_KEYS.includes(key) ? Number(value) : value;
}

/**
 * Sorts a short list that is already loaded completely, such as users or sources.
 * Long lists are sorted by the server, because the browser has only one page of them.
 */
export function sortRows(rows, { key, order }) {
  const direction = order === 'asc' ? 1 : -1;

  return rows.toSorted((a, b) => {
    const left = getSortValue(a, key);
    const right = getSortValue(b, key);

    // Rows without a value stay at the end in both directions.
    if (left === null || right === null) {
      return (left === null) - (right === null);
    }
    const difference =
      typeof left === 'string' ? left.localeCompare(right) : left - right;
    return difference * direction;
  });
}
