/** Values are minutes. */
export const SYNC_INTERVALS = [
  { value: '10', label: 'Every 10 minutes' },
  { value: '15', label: 'Every 15 minutes' },
  { value: '60', label: 'Every hour' },
  { value: '360', label: 'Every 6 hours' },
  { value: '1440', label: 'Once a day' },
];

export function getIntervalLabel(minutes) {
  const known = SYNC_INTERVALS.find((item) => item.value === String(minutes));
  return known?.label ?? `Every ${minutes} minutes`;
}
