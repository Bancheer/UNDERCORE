import { timingSafeEqual, createHash } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { getCampaigns, getStatistics } from './data.js';
import { removeFields, sendError, simulateFailures } from './failures.js';

const wholeNumber = z.string().regex(/^\d+$/).transform(Number);
const pagination = {
  page: wholeNumber.pipe(z.number().min(1)).default(1),
  limit: wholeNumber.pipe(z.number().min(1).max(500)).default(100),
};
const campaignsQuery = z.strictObject({
  ...pagination,
  status: z.enum(['draft', 'active', 'paused', 'archived']).optional(),
});
const statisticsQuery = z
  .strictObject({ ...pagination, from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => from <= to, 'The start date is after the end date');

/** Hashes have equal lengths, and timingSafeEqual() does not reveal how many match. */
function isSameKey(sent, expected) {
  const hash = (text) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(sent), hash(expected));
}

function requireApiKey(apiKey) {
  return (req, res, next) => {
    if (isSameKey(req.get('X-Api-Key') ?? '', apiKey)) {
      next();
    } else {
      sendError(res, 401, 'INVALID_API_KEY', 'Send a valid key in the X-Api-Key header');
    }
  };
}

/** Returns the checked query, or sends 400 and returns undefined. */
function readQuery(schema, req, res) {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    sendError(res, 400, 'INVALID_QUERY', z.prettifyError(result.error));
  }
  return result.data;
}

function sendPage(res, rows, { page, limit }) {
  const pageRows = rows.slice((page - 1) * limit, page * limit);
  res.json({
    data: res.locals.isIncomplete ? pageRows.map(removeFields) : pageRows,
    pagination: {
      page,
      limit,
      total: rows.length,
      total_pages: Math.ceil(rows.length / limit),
    },
  });
}

/** options: { apiKey, delayMs, failureMode, failureRate }, see config.js */
export function createMockApi({
  apiKey,
  delayMs = 0,
  failureMode = 'none',
  failureRate = 1,
}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(simulateFailures({ delayMs, failureMode, failureRate }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', requireApiKey(apiKey));

  app.get('/api/campaigns', (req, res) => {
    const query = readQuery(campaignsQuery, req, res);
    if (query) {
      const { status } = query;
      const rows = getCampaigns().filter((row) => !status || row.status === status);
      sendPage(res, rows, query);
    }
  });

  app.get('/api/campaigns/:id', (req, res) => {
    const campaign = getCampaigns().find((row) => row.id === req.params.id);
    if (!campaign) {
      sendError(res, 404, 'NOT_FOUND', 'Campaign was not found');
      return;
    }
    res.json({ data: res.locals.isIncomplete ? removeFields(campaign) : campaign });
  });

  app.get('/api/statistics', (req, res) => {
    const query = readQuery(statisticsQuery, req, res);
    if (query) {
      sendPage(res, getStatistics(query), query);
    }
  });

  app.get('/api/statistics/:campaignId', (req, res) => {
    const query = readQuery(statisticsQuery, req, res);
    if (!query) {
      return;
    }
    const { campaignId } = req.params;
    if (!getCampaigns().some((row) => row.id === campaignId)) {
      sendError(res, 404, 'NOT_FOUND', 'Campaign was not found');
      return;
    }
    sendPage(res, getStatistics({ ...query, campaignId }), query);
  });

  app.use((req, res) => sendError(res, 404, 'NOT_FOUND', 'Unknown address'));

  return app;
}
