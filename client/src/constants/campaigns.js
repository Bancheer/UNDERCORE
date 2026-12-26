export const CAMPAIGN_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
];

export const COUNTRIES = [
  { value: 'AU', label: 'Australia' },
  { value: 'BR', label: 'Brazil' },
  { value: 'CA', label: 'Canada' },
  { value: 'DE', label: 'Germany' },
  { value: 'ES', label: 'Spain' },
  { value: 'FR', label: 'France' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'IT', label: 'Italy' },
  { value: 'PL', label: 'Poland' },
  { value: 'US', label: 'United States' },
];

export const VERTICALS = [
  'Beauty',
  'E-commerce',
  'Education',
  'Finance',
  'Fitness',
  'Home services',
  'Software',
  'Travel',
].map((name) => ({ value: name, label: name }));

/** ROI from this value and above counts as high performance. */
export const HIGH_PERFORMANCE_ROI = 30;
