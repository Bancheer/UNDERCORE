const DAY_MS = 86_400_000;
const DEFAULT_RANGE_DAYS = 30;

/*
 * A reporting day is a "YYYY-MM-DD" string in UTC. Strings in this format can be
 * compared with < and >, and they do not shift with the timezone of the computer.
 */
export function getToday(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function addDays(isoDate, days) {
  return new Date(Date.parse(isoDate) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Number of days in a range, both ends included. */
export function countDays({ from, to }) {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
}

/** The period of the same length that ends right before this one starts. */
export function getPreviousRange(range) {
  return { from: addDays(range.from, -countDays(range)), to: addDays(range.from, -1) };
}

/** The last 30 full days. Today is not finished yet, so it is left out. */
export function getDefaultRange(today = getToday()) {
  return { from: addDays(today, -DEFAULT_RANGE_DAYS), to: addDays(today, -1) };
}
