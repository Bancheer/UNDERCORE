import { z } from 'zod';
import { REPORT_GROUPS, REPORT_SORT_KEYS } from '../repositories/reportRepository.js';
import { REPORT_COLUMNS } from '../services/reportService.js';
import { campaignFilters, campaignStatus, queryWithRange } from './common.js';

const reportFields = {
  ...campaignFilters,
  status: campaignStatus.optional(),
  groupBy: z.enum(REPORT_GROUPS).default('campaign'),
  sort: z.enum(REPORT_SORT_KEYS).default('profit'),
  order: z.enum(['asc', 'desc']).default('desc'),
};

export const reportQuery = queryWithRange(reportFields);

/** ?columns=spend,profit,roi */
export const reportExportQuery = queryWithRange({
  ...reportFields,
  columns: z
    .string()
    .transform((names) => names.split(','))
    .pipe(z.array(z.enum(REPORT_COLUMNS)).max(REPORT_COLUMNS.length))
    .optional(),
});
