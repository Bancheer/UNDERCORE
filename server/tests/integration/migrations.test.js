import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  getMigrationStatus,
  readMigrationFiles,
  runMigrations,
} from '../../database/migrator.js';
import { closeDatabase, pool } from '../../src/config/database.js';

async function listTables() {
  const { rows } = await pool.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' ORDER BY table_name`,
  );
  return rows.map((row) => row.table_name);
}

// vitest.config.js guarantees that this is the test database
beforeEach(() => pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public'));
afterAll(closeDatabase);

describe('migrations', () => {
  it('creates every table in an empty database', async () => {
    const before = await getMigrationStatus();
    const names = await runMigrations();
    const after = await getMigrationStatus();

    expect(before.every((item) => item.appliedAt === null)).toBe(true);
    expect(after.every((item) => item.appliedAt instanceof Date)).toBe(true);
    expect(names).toHaveLength(after.length);
    expect(await listTables()).toEqual([
      'activity_logs',
      'campaign_notes',
      'campaign_statistics',
      'campaigns',
      'integrations',
      'notification_settings',
      'notifications',
      'schema_migrations',
      'synchronization_logs',
      'telegram_messages',
      'traffic_sources',
      'user_preferences',
      'users',
    ]);
  });

  it('does nothing the second time', async () => {
    await runMigrations();
    expect(await runMigrations()).toEqual([]);
  });

  it('applies each file once when two servers start together', async () => {
    const results = await Promise.all([runMigrations(), runMigrations()]);
    const files = await readMigrationFiles();

    expect(results.flat()).toEqual(files.map((file) => file.name));
  });

  it('refuses a file that was changed after it had been applied', async () => {
    const file = { name: '001_first.sql', sql: 'CREATE TABLE first (id INT)' };
    await runMigrations([{ ...file, checksum: 'original' }]);

    await expect(runMigrations([{ ...file, checksum: 'edited' }])).rejects.toThrow(
      '001_first.sql was changed',
    );
  });

  it('leaves nothing behind when one of the files fails', async () => {
    const files = [
      { name: '001_good.sql', sql: 'CREATE TABLE good (id INT)', checksum: 'a' },
      { name: '002_bad.sql', sql: 'CREATE TABLE oops (id WRONG_TYPE)', checksum: 'b' },
    ];

    await expect(runMigrations(files)).rejects.toThrow('002_bad.sql failed');
    expect(await listTables()).toEqual([]);
  });
});
