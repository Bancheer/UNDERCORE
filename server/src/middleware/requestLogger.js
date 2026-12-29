import { logger } from '../utils/logger.js';

/** Writes one log line per request, after the response has been sent. */
export function requestLogger(req, res, next) {
  const startedAt = performance.now();

  res.on('finish', () => {
    logger.info('Request completed', {
      requestId: req.id,
      method: req.method,
      // The query string is left out because it may contain private data.
      path: req.originalUrl.split('?')[0],
      statusCode: res.statusCode,
      // Only the id: names and emails do not belong in a log
      userId: req.user?.id,
      // User 1 of the demo is not user 1 of the application
      isDemo: req.session?.isDemo || undefined,
      durationMs: Math.round(performance.now() - startedAt),
    });
  });

  next();
}
