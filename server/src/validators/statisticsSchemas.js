import { z } from 'zod';
import { addDays, getToday } from '../utils/dates.js';
import { day, money, numberFromText, pagination, queryWithRange } from './common.js';

const HISTORY_DAYS = 90;
const counter = z.int().min(0).max(999_999_999_999);

export const statisticsListQuery = queryWithRange({
  ...pagination,
  campaignId: numberFromText.optional(),
  dataSource: z.enum(['manual', 'mock', 'binom']).optional(),
});

const statisticsFields = z.strictObject({
  impressions: counter,
  clicks: counter,
  conversions: counter,
  spend: money,
  revenue: money,
});

export const createStatisticsBody = statisticsFields.extend({
  date: day.refine(
    (date) => date <= getToday() && date > addDays(getToday(), -HISTORY_DAYS),
    `The date must be within the last ${HISTORY_DAYS} days`,
  ),
});

export const updateStatisticsBody = statisticsFields
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, 'Send at least one field');
