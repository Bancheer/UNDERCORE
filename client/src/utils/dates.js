const DAY_MS = 24 * 60 * 60 * 1000;

/** How many days of history the demo data covers, today included. */
export const HISTORY_DAYS = 90;

/*
 * A reporting day is a "YYYY-MM-DD" string in UTC. Strings in this format can be
 * compared with < and >, and they do not shift with the timezone of the computer.
 */
export function toIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function getToday() {
  return toIsoDate(new Date());
}

export function addDays(isoDate, days) {
  return toIsoDate(new Date(Date.parse(isoDate) + days * DAY_MS));
}

/** Number of days in a range, both ends included. */
export function countDays({ from, to }) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
}

/** Every day of the range as a list of strings. */
export function listDays(range) {
  return Array.from({ length: countDays(range) }, (_, index) =>
    addDays(range.from, index),
  );
}

/** The period of the same length that ends right before this range starts. */
export function getPreviousRange(range) {
  return { from: addDays(range.from, -countDays(range)), to: addDays(range.from, -1) };
}

/**
 * "Last 7 days" and "Last 30 days" end yesterday. Today is not finished yet,
 * so including it would make every comparison look like a drop.
 */
export function getPresetRange(preset, today = getToday()) {
  const yesterday = addDays(today, -1);

  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday':
      return { from: yesterday, to: yesterday };
    case 'last7':
      return { from: addDays(today, -7), to: yesterday };
    case 'last30':
      return { from: addDays(today, -30), to: yesterday };
    default:
      throw new Error(`Unknown date preset: ${preset}`);
  }
}
