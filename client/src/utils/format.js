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

/*
 * Intl.NumberFormat accepts a decimal string such as "12450.10" and formats it
 * exactly, so money never has to become a floating-point number on the way.
 * signDisplay "exceptZero" adds an explicit plus sign to positive values.
 */
const MONEY = { style: 'currency', currency: 'USD' };
const PERCENT = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

const formatters = {
  money: new Intl.NumberFormat('en-US', MONEY),
  signedMoney: new Intl.NumberFormat('en-US', { ...MONEY, signDisplay: 'exceptZero' }),
  compactMoney: new Intl.NumberFormat('en-US', {
    ...MONEY,
    notation: 'compact',
    maximumFractionDigits: 1,
  }),
  number: new Intl.NumberFormat('en-US', PERCENT),
  signedNumber: new Intl.NumberFormat('en-US', { ...PERCENT, signDisplay: 'exceptZero' }),
  integer: new Intl.NumberFormat('en-US'),
  date: new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }),
  shortDate: new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: '2-digit',
  }),
};

/** An undefined ratio arrives as null and is shown as an em dash, never as NaN. */
function formatOrDash(value, format) {
  return value === null || value === undefined ? EMPTY_VALUE : format(value);
}

/** "$12,450.00" */
export function formatMoney(value) {
  return formatOrDash(value, (money) => formatters.money.format(money));
}

/** "+$2,840.00" or "-$840.00" */
export function formatSignedMoney(value) {
  return formatOrDash(value, (money) => formatters.signedMoney.format(money));
}

/** "$12.5K", for chart axes only */
export function formatCompactMoney(value) {
  return formatOrDash(value, (money) => formatters.compactMoney.format(money));
}

/** "3.42%" */
export function formatPercent(value) {
  return formatOrDash(value, (percent) => `${formatters.number.format(percent)}%`);
}

/** "+24.84%" or "-12.40%" */
export function formatSignedPercent(value) {
  return formatOrDash(value, (percent) => `${formatters.signedNumber.format(percent)}%`);
}

/** "+4.10 pp": the difference between two percentages is measured in points */
export function formatPoints(value) {
  return formatOrDash(value, (points) => `${formatters.signedNumber.format(points)} pp`);
}

/** "18,204" */
export function formatInteger(value) {
  return formatOrDash(value, (number) => formatters.integer.format(number));
}

/** "Dec 25, 2026" */
export function formatDate(isoDate) {
  return formatOrDash(isoDate, (date) => formatters.date.format(new Date(date)));
}

/** "Dec 25" */
export function formatShortDate(isoDate) {
  return formatOrDash(isoDate, (date) => formatters.shortDate.format(new Date(date)));
}

/** "Nov 26 – Dec 25, 2026" */
export function formatDateRange({ from, to }) {
  if (from === to) {
    return formatDate(from);
  }
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${sameYear ? formatShortDate(from) : formatDate(from)} – ${formatDate(to)}`;
}

function createMomentFormatter(timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  });
}

let momentFormatter = createMomentFormatter('UTC');

/**
 * The time zone of the user, for moments such as "last login". Days of statistics always
 * stay in UTC: otherwise two people would see different totals for the same day.
 */
export function setTimeZone(timeZone) {
  try {
    momentFormatter = createMomentFormatter(timeZone);
  } catch {
    // An older browser may not know a zone that the server accepted
    momentFormatter = createMomentFormatter('UTC');
  }
}

/** "Dec 25, 14:32 UTC" for a full moment of time such as "2026-12-25T14:32:08Z" */
export function formatDateTime(isoTime) {
  return formatOrDash(isoTime, (time) => momentFormatter.format(new Date(time)));
}

/** "CMP-00482" */
export function formatCampaignId(id) {
  return `CMP-${String(id).padStart(5, '0')}`;
}
