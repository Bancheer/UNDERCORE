const EMPTY_VALUE = '—';

const utcTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Formats a Date as "14:32:08 UTC". */
export function formatUtcTime(date) {
  return date ? `${utcTimeFormatter.format(date)} UTC` : EMPTY_VALUE;
}

/** Formats seconds as "02:05:09" (hours can exceed 24). */
export function formatDuration(totalSeconds) {
  if (totalSeconds === null || totalSeconds === undefined) {
    return EMPTY_VALUE;
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}
