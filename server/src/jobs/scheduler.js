import cron from 'node-cron';
import { env } from '../config/env.js';
import { deleteOldRecords } from '../repositories/cleanupRepository.js';
import { checkCampaigns } from '../services/alertService.js';
import { refreshDemo } from '../services/demoService.js';
import { synchronizeDue } from '../services/syncService.js';
import { sendPendingMessages } from '../services/telegramService.js';
import { logger } from '../utils/logger.js';

const EVERY_MINUTE = '* * * * *';

/**
 * Synchronization wakes up every minute but usually has nothing to do: the frequency of
 * each integration is chosen in the interface and stored in the database.
 */
const JOBS = [
  { name: 'synchronization', schedule: EVERY_MINUTE, run: synchronizeDue },
  { name: 'campaign check', schedule: env.jobs.alertsCron, run: checkCampaigns },
  { name: 'telegram', schedule: EVERY_MINUTE, run: sendPendingMessages },
  { name: 'cleanup', schedule: env.jobs.cleanupCron, run: deleteOldRecords },
];

/** Dates of the demo data are counted from "now", so without it the demo would grow old. */
const DEMO_JOB = { name: 'demo data', schedule: '5 */3 * * *', run: refreshDemo };

const tasks = [];
const running = new Set();

/** A failed job is written to the log and must never stop the server. */
export async function runJob({ name, run }) {
  const startedAt = performance.now();
  try {
    const result = await run();
    const durationMs = Math.round(performance.now() - startedAt);
    // Empty runs happen every minute, so they are visible only with LOG_LEVEL=debug
    const level = result === 0 ? 'debug' : 'info';
    logger[level]('Job completed', { job: name, result, durationMs });
  } catch (error) {
    const durationMs = Math.round(performance.now() - startedAt);
    logger.error('Job failed', { job: name, durationMs, error });
  }
}

/** Runs a job and remembers it, so stopJobs() can wait for the end. */
async function runTracked(job) {
  const execution = runJob(job);
  running.add(execution);
  await execution;
  running.delete(execution);
}

function scheduleJob(job) {
  const task = cron.schedule(
    job.schedule,
    () => runTracked(job),
    // noOverlap: a run that takes longer than its interval is not started twice
    { name: job.name, timezone: 'UTC', noOverlap: true },
  );
  tasks.push(task);
}

/** Creates the demo data now and then regularly, also when JOBS_ENABLED is false. */
export function startDemo() {
  runTracked(DEMO_JOB);
  scheduleJob(DEMO_JOB);
}

export function startJobs() {
  JOBS.forEach(scheduleJob);
  logger.info('Jobs started', { jobs: JOBS.map((job) => job.name) });
}

/** No new runs. Resolves when the current ones are finished. */
export async function stopJobs() {
  await Promise.all(tasks.splice(0).map((task) => task.destroy()));
  await Promise.all(running);
}
