import { createServer } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '../../../mock-api/src/app.js';
import { closeDatabase, pool } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';
import { runJob, startJobs, stopJobs } from '../../src/jobs/scheduler.js';
import { deleteOldRecords } from '../../src/repositories/cleanupRepository.js';
import { checkCampaigns } from '../../src/services/alertService.js';
import { synchronizeDue } from '../../src/services/syncService.js';
import { sendPendingMessages } from '../../src/services/telegramService.js';
import {
  ADMIN,
  BUYER,
  createFixture,
  daysAgo,
  insertCampaign,
  insertStatistics,
  OTHER_BUYER,
  signInAs,
  today,
} from '../helpers/fixture.js';

const LOSS = [1000, 100, 1, '80.00', '20.00'];
const WEAK = [1000, 100, 1, '80.00', '82.00'];
const OVER_BUDGET = [1000, 100, 9, '120.00', '300.00'];
const TELEGRAM = 3;

const admin = signInAs(ADMIN);
const query = async (sql, params) => (await pool.query(sql, params)).rows;
const readNotifications = () =>
  query(
    `SELECT user_id, type, campaign_id, value FROM notifications ORDER BY type, user_id`,
  );

/** Listens on the port from vitest.config.js. */
function listen(handler, url) {
  const server = createServer(handler);
  return new Promise((resolve) =>
    server.listen(new URL(url).port, '127.0.0.1', () => resolve(server)),
  );
}
const close = (server) =>
  new Promise((resolve) => {
    server.closeAllConnections();
    server.close(resolve);
  });

let telegram;
let telegramAnswer;
let received;

beforeAll(async () => {
  telegram = await listen(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    received.push({ path: req.url, ...JSON.parse(text) });
    const [status, body] = telegramAnswer(received.length);
    res.writeHead(status).end(JSON.stringify(body));
  }, env.telegram.apiUrl);
});
beforeEach(async () => {
  received = [];
  telegramAnswer = () => [200, { ok: true, result: {} }];
  await createFixture();
  await pool.query('INSERT INTO notification_settings (user_id) SELECT id FROM users');
});
afterAll(async () => {
  await close(telegram);
  await closeDatabase();
});

describe('checkCampaigns', () => {
  it('tells the buyer and administrators, but nobody else', async () => {
    const id = await insertCampaign();
    await insertStatistics(id, daysAgo(1), LOSS);

    expect(await checkCampaigns()).toBe(2);
    expect(await readNotifications()).toEqual(
      [ADMIN, BUYER].map((userId) => ({
        user_id: userId,
        type: 'negative_profit',
        campaign_id: id,
        value: '-60.00',
      })),
    );
  });

  it('reports the same event once, even when two checks run together', async () => {
    await insertStatistics(await insertCampaign(), daysAgo(1), LOSS);
    const counts = await Promise.all([checkCampaigns(), checkCampaigns()]);
    expect(counts.toSorted()).toEqual([0, 2]);
    expect(await checkCampaigns()).toBe(0);
  });

  it('uses the rules of each person', async () => {
    await insertStatistics(await insertCampaign(), daysAgo(1), WEAK);
    await pool.query(
      'UPDATE notification_settings SET min_roi_percent = 2 WHERE user_id = $1',
      [ADMIN],
    );
    await checkCampaigns();
    expect((await readNotifications()).map((item) => item.user_id)).toEqual([BUYER]);
  });

  it('reports a budget at once and a loss only after the day is over', async () => {
    const id = await insertCampaign();
    await insertStatistics(id, today, [1000, 100, 0, '120.00', '0.00']);
    await checkCampaigns();
    const types = (await readNotifications()).map((item) => item.type);
    expect(new Set(types)).toEqual(new Set(['budget_exceeded']));
  });

  it('waits for the final numbers of yesterday', async () => {
    const id = await insertCampaign();
    const rowId = await insertStatistics(id, daysAgo(1), LOSS);
    const setUpdated = (moment) =>
      pool.query('UPDATE campaign_statistics SET updated_at = $2 WHERE id = $1', [
        rowId,
        moment,
      ]);
    await setUpdated(`${daysAgo(1)}T23:50:00Z`);
    expect(await checkCampaigns()).toBe(0);
    await setUpdated(`${today}T00:00:30Z`);
    expect(await checkCampaigns()).toBe(2);
  });

  it('ignores paused campaigns, older days and deactivated people', async () => {
    await insertStatistics(await insertCampaign({ status: 'paused' }), daysAgo(1), LOSS);
    await insertStatistics(await insertCampaign(), daysAgo(2), LOSS);
    expect(await checkCampaigns()).toBe(0);

    await insertStatistics(await insertCampaign(), daysAgo(1), LOSS);
    await pool.query('UPDATE users SET is_active = false WHERE id = $1', [BUYER]);
    expect(await checkCampaigns()).toBe(1);
  });
});

describe('assigned campaigns', () => {
  it('tells the new buyer about one and about several', async () => {
    const ids = [await insertCampaign(), await insertCampaign()];
    const assign = (list) =>
      admin
        .post(`/api/v1/users/${OTHER_BUYER}/campaigns`)
        .send({ ids: list })
        .expect(200);
    await assign([ids[0]]);
    await assign(ids);
    await assign(ids); // nothing has moved

    const rows = await readNotifications();
    expect(rows).toEqual([
      expect.objectContaining({ user_id: OTHER_BUYER, campaign_id: ids[0] }),
      expect.objectContaining({ user_id: OTHER_BUYER, campaign_id: ids[1] }),
    ]);
    await admin
      .patch(`/api/v1/campaigns/${ids[0]}`)
      .send({ assignedUserId: BUYER })
      .expect(200);
    expect(await readNotifications()).toHaveLength(3);
  });
});

describe('synchronizeDue', () => {
  let mockApi;
  beforeAll(async () => {
    mockApi = await listen(
      createMockApi({ apiKey: env.mockApi.apiKey }),
      env.mockApi.url,
    );
  });
  afterAll(() => mockApi && close(mockApi));

  const enable = (interval = 10) =>
    pool.query(
      `UPDATE integrations SET is_enabled = true, sync_interval_minutes = $1
       WHERE provider IN ('mock', 'binom')`,
      [interval],
    );
  const insertRun = (minutes, status = 'success') =>
    pool.query(
      `INSERT INTO synchronization_logs
         (integration_id, trigger_type, status, started_at, finished_at)
       VALUES (1, 'schedule', $2, now() - make_interval(mins => $1), now())`,
      [minutes, status],
    );

  it('does nothing while integrations are off', async () => {
    expect(await synchronizeDue()).toBe(0);
  });

  it('respects the interval and skips a provider without a key', async () => {
    await enable();
    expect(await synchronizeDue()).toBe(1); // Binom is on too, but has no key
    expect(await synchronizeDue()).toBe(0);

    await pool.query('DELETE FROM synchronization_logs');
    await insertRun(9);
    expect(await synchronizeDue()).toBe(0);
    await pool.query('DELETE FROM synchronization_logs');
    await insertRun(10);
    expect(await synchronizeDue()).toBe(1);
  });

  it('reports a recovery once and stays silent about usual runs', async () => {
    await enable();
    await insertRun(20, 'failed');
    await synchronizeDue();
    expect(await readNotifications()).toMatchObject([
      { user_id: ADMIN, type: 'sync_completed' },
    ]);

    await pool.query(
      `UPDATE synchronization_logs SET started_at = started_at - interval '1 hour'`,
    );
    await synchronizeDue();
    expect(await readNotifications()).toHaveLength(1);
  });

  it('reports a failure once, not after every run', async () => {
    await close(mockApi);
    mockApi = undefined;
    await enable();
    await synchronizeDue();
    await pool.query(
      `UPDATE synchronization_logs SET started_at = started_at - interval '1 hour'`,
    );
    await synchronizeDue();

    expect(await query('SELECT status FROM synchronization_logs')).toHaveLength(2);
    expect(await readNotifications()).toMatchObject([
      { user_id: ADMIN, type: 'sync_failed' },
    ]);
  });
});

describe('Telegram', () => {
  const enable = () =>
    admin
      .patch(`/api/v1/integrations/${TELEGRAM}`)
      .send({ isEnabled: true, chatId: '-100500' })
      .expect(200);
  const readQueue = () =>
    query('SELECT status, attempts, topic FROM telegram_messages ORDER BY id');
  const sendTest = () => admin.post(`/api/v1/integrations/${TELEGRAM}/test`);

  it('is off by default: nothing is queued or sent', async () => {
    await insertStatistics(await insertCampaign(), daysAgo(1), LOSS);
    await checkCampaigns();
    await sendPendingMessages();
    expect(await readQueue()).toEqual([]);
    expect(received).toEqual([]);
  });

  it('sends one message about an event that two people see', async () => {
    await enable();
    const id = await insertCampaign({ name: 'Facebook PL' });
    await insertStatistics(id, daysAgo(1), LOSS);
    await checkCampaigns();

    expect(await sendPendingMessages()).toBe(1);
    expect(await sendPendingMessages()).toBe(0);
    expect(received).toEqual([
      {
        path: '/bot1:test-token/sendMessage',
        chat_id: '-100500',
        text: expect.stringContaining('Campaign: Facebook PL'),
      },
    ]);
  });

  it('keeps silent about the same problem during the cooldown', async () => {
    await enable();
    const id = await insertCampaign();
    await insertStatistics(id, daysAgo(1), OVER_BUDGET);
    await checkCampaigns();
    await insertStatistics(id, today, OVER_BUDGET);
    await checkCampaigns();

    expect(await query('SELECT id FROM notifications')).toHaveLength(4);
    expect(await readQueue()).toHaveLength(1);
  });

  it('waits as long as Telegram asks and then delivers', async () => {
    await enable();
    await insertStatistics(await insertCampaign(), daysAgo(1), LOSS);
    await checkCampaigns();
    telegramAnswer = () => [429, { ok: false, parameters: { retry_after: 40 } }];
    await expect(sendPendingMessages()).rejects.toMatchObject({ code: 'RATE_LIMITED' });

    const [{ wait }] = await query(
      `SELECT EXTRACT(EPOCH FROM next_attempt_at - now())::int AS wait
       FROM telegram_messages`,
    );
    expect(wait).toBeGreaterThan(30);
    expect(wait).toBeLessThanOrEqual(40);

    telegramAnswer = () => [200, { ok: true }];
    await pool.query('UPDATE telegram_messages SET next_attempt_at = now()');
    expect(await sendPendingMessages()).toBe(1);
    expect(await readQueue()).toMatchObject([{ status: 'sent', attempts: 2 }]);
  });

  it('gives up at once when the chat or the token is wrong', async () => {
    await enable();
    await insertStatistics(await insertCampaign(), daysAgo(1), LOSS);
    await checkCampaigns();
    telegramAnswer = () => [400, { ok: false, description: 'chat not found' }];
    await expect(sendPendingMessages()).rejects.toMatchObject({
      code: 'REQUEST_REJECTED',
    });
    expect(await readQueue()).toMatchObject([{ status: 'failed' }]);
  });

  it('two servers do not send the same message twice', async () => {
    await enable();
    await insertStatistics(await insertCampaign(), daysAgo(1), LOSS);
    await checkCampaigns();
    await Promise.all([sendPendingMessages(), sendPendingMessages()]);
    expect(received).toHaveLength(1);
  });

  it('sends a test message and never shows the token', async () => {
    expect((await sendTest().expect(409)).body.error.code).toBe('NOT_CONFIGURED');
    await enable();
    const { data } = (await sendTest().expect(200)).body;
    expect(data.connectionStatus).toBe('connected');

    telegramAnswer = () => [401, { ok: false }];
    const { error } = (await sendTest().expect(502)).body;
    expect(JSON.stringify(error)).not.toContain('test-token');
  });
});

describe('cleanup', () => {
  it('deletes only what is older than its limit', async () => {
    await pool.query(
      `INSERT INTO synchronization_logs
         (integration_id, trigger_type, status, started_at, finished_at)
       SELECT 1, 'schedule', status, now() - make_interval(days => age), now()
       FROM (VALUES ('success', 50), ('success', 40), ('failed', 35), ('failed', 5))
         AS runs (status, age)`,
    );
    await pool.query(
      `INSERT INTO notifications
         (user_id, type, title, message, dedupe_key, created_at, read_at)
       SELECT 1, 'low_roi', 'T', 'M', age::text, now() - make_interval(days => age),
              CASE WHEN is_read THEN now() END
       FROM (VALUES (100, true), (101, false), (200, false), (10, true))
         AS items (age, is_read)`,
    );

    // The success from 40 days ago stays: it is the last one of this integration
    expect(await deleteOldRecords()).toEqual({
      synchronizationLogs: 2,
      telegramMessages: 0,
      notifications: 2,
      activityLogs: 0,
    });
  });
});

describe('scheduler', () => {
  it('survives a failed job', async () => {
    await expect(
      runJob({
        name: 'broken',
        run: () => {
          throw new Error('unexpected');
        },
      }),
    ).resolves.toBeUndefined();
  });

  it('starts jobs by the clock and stops them', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(new Date(`${today}T10:04:58Z`));
    const spy = vi.spyOn(pool, 'query').mockResolvedValue({ rows: [], rowCount: 0 });
    try {
      startJobs();
      expect(spy).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(3000);
      const sqlTexts = spy.mock.calls.map(([sql]) => sql).join('\n');
      expect(sqlTexts).toContain('campaign_statistics'); // the check at :05
      expect(sqlTexts).toContain('synchronization_logs');

      await stopJobs();
      spy.mockClear();
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
