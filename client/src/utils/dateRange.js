import { addDays, getPresetRange, getToday, HISTORY_DAYS } from './dates.js';

export const DATE_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
];

export const DEFAULT_RANGE_FILTERS = { range: 'last30', from: '', to: '' };

const RANGE_STORAGE_KEY = 'undercore.defaultRange';

/** The period that Overview opens with. The user chooses it in Settings. */
export function readDefaultRange() {
  const saved = localStorage.getItem(RANGE_STORAGE_KEY);
  const isKnown = DATE_PRESETS.some((preset) => preset.value === saved);
  return isKnown ? saved : DEFAULT_RANGE_FILTERS.range;
}

export function saveDefaultRange(range) {
  localStorage.setItem(RANGE_STORAGE_KEY, range);
}

export function getFirstAvailableDay(today = getToday()) {
  return addDays(today, 1 - HISTORY_DAYS);
}

/** Returns a message for the user, or null when the custom range is correct. */
export function getRangeError({ from, to }, today = getToday()) {
  const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !isNaN(Date.parse(text));

  if (!isDate(from) || !isDate(to)) return 'Enter both dates';
  if (from > to) return 'The start date is after the end date';
  if (to > today) return 'The end date is in the future';
  if (from < getFirstAvailableDay(today)) return 'Data is available for 90 days only';
  return null;
}

/**
 * Turns filters from the address into { from, to }. Anyone can edit the address,
 * so an incorrect range falls back to the default one.
 */
export function resolveDateRange({ range, from, to }) {
  if (range === 'custom' && getRangeError({ from, to }) === null) {
    return { from, to };
  }
  const isKnownPreset = DATE_PRESETS.some((preset) => preset.value === range);
  return getPresetRange(isKnownPreset ? range : DEFAULT_RANGE_FILTERS.range);
}
