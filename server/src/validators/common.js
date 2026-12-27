import { z } from 'zod';
import { countDays, getDefaultRange } from '../utils/dates.js';

const FIRST_DAY = '2000-01-01';
const MAX_RANGE_DAYS = 366;

/** Everything in an address is text, so "433" has to become 433. */
export const numberFromText = z
  .string()
  .regex(/^\d+$/, 'Must be a positive whole number')
  .transform(Number)
  .pipe(z.int().positive());

export const id = z.int().positive();
export const idParams = z.object({ id: numberFromText });

/** PostgreSQL cannot store the character with code 0 in a text. */
export function text(min, max) {
  return z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((value) => !value.includes('\0'), 'Contains a forbidden character');
}

export const countryCode = z.string().regex(/^[A-Z]{2}$/, 'Use a code such as US');
export const vertical = text(1, 60);

export const day = z.iso.date('Use a real date in the format YYYY-MM-DD');

/** For filters. PostgreSQL has no year 0, so without a limit it would answer with an error. */
export const filterDay = day.refine(
  (date) => date >= FIRST_DAY,
  `The earliest date is ${FIRST_DAY}`,
);

/**
 * Money travels as text: a JSON number would become a binary fraction in JavaScript,
 * and 0.1 + 0.2 would no longer be 0.3.
 */
export const money = z
  .string('Send the amount as text, for example "150.50"')
  .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter an amount such as "150.50"');

export const campaignStatus = z.enum(['draft', 'active', 'paused', 'archived']);

export const pagination = {
  page: numberFromText.pipe(z.number().max(1_000_000)).default(1),
  limit: numberFromText.pipe(z.number().max(100)).default(20),
};

/** Which campaigns to include. Used by campaigns, the dashboard and reports. */
export const campaignFilters = {
  sourceId: numberFromText.optional(),
  userId: numberFromText.optional(),
  country: countryCode.optional(),
  vertical: vertical.optional(),
};

/**
 * A query with a period. Without dates it is the last 30 full days.
 * strictObject refuses unknown names: otherwise a typo such as ?stauts=active would
 * silently return all campaigns.
 */
export function queryWithRange(fields = {}) {
  return z
    .strictObject({ from: day.optional(), to: day.optional(), ...fields })
    .superRefine(({ from, to }, context) => {
      const fail = (path, message) =>
        context.addIssue({ code: 'custom', path: [path], message });

      if (!from && !to) return;
      if (!from) fail('from', 'Send both dates or none');
      else if (!to) fail('to', 'Send both dates or none');
      else if (from > to) fail('from', 'The start date is after the end date');
      else if (from < FIRST_DAY) fail('from', `The earliest date is ${FIRST_DAY}`);
      else if (countDays({ from, to }) > MAX_RANGE_DAYS) {
        fail('to', `The period cannot be longer than ${MAX_RANGE_DAYS} days`);
      }
    })
    .transform((query) => (query.from ? query : { ...query, ...getDefaultRange() }));
}
