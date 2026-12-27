import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { closeDatabase, pool } from '../src/config/database.js';
import { getMigrationStatus, runMigrations } from './migrator.js';
import { resetDatabase } from './reset.js';

const QUERIES_URL = new URL('./queries/', import.meta.url);

async function seed() {
  // Loaded only here: production needs migrations but never the demo data
  const { DEMO_PASSWORD, seedDatabase } = await import('./seeds/seed.js');
  console.table(await seedDatabase());
  console.log(`Demo login: demo@undercore.example, password: ${DEMO_PASSWORD}`);
}

/**
 * Creates an administrator, for example the first one in production, where demo accounts
 * do not exist. The password is random and shown once: a password typed as a part of the
 * command would stay in the history of the terminal.
 */
async function createAdmin(email, fullName) {
  const { createUser } = await import('../src/services/userService.js');
  const { createUserBody } = await import('../src/validators/userSchemas.js');
  const password = randomBytes(15).toString('base64url');
  const input = createUserBody.safeParse({ email, fullName, role: 'admin', password });

  if (!input.success) {
    throw new Error('Usage: npm run db:create-admin name@company.com "Full Name"');
  }
  const user = await createUser(null, input.data);
  console.log(`Administrator created: ${user.email}`);
  console.log(`Password: ${password}`);
  console.log('It will not be shown again. Sign in and change it in the settings.');
}

/** Runs an example from the queries folder. The beginning of its name is enough. */
async function runExample(prefix) {
  const fileNames = (await readdir(QUERIES_URL)).sort();
  const fileName = prefix && fileNames.find((name) => name.startsWith(prefix));

  if (!fileName) {
    console.log(`Choose an example, for example: npm run db:query 01\n`);
    console.log(fileNames.join('\n'));
    return;
  }

  const sql = await readFile(new URL(fileName, QUERIES_URL), 'utf8');
  console.log(sql);

  // One connection for the whole file, because some examples contain a transaction.
  // Several statements give an array of results, one statement gives a single result.
  const results = [await pool.query(sql)].flat();
  for (const { fields, rows } of results) {
    if (fields.length > 0) console.table(rows);
  }
}

const COMMANDS = {
  async migrate() {
    const names = await runMigrations();
    console.log(
      names.length > 0 ? `Applied:\n${names.join('\n')}` : 'The database is up to date',
    );
  },
  async status() {
    const migrations = await getMigrationStatus();
    console.table(
      migrations.map(({ name, appliedAt }) => ({
        migration: name,
        applied: appliedAt?.toISOString() ?? 'waiting',
      })),
    );
  },
  seed,
  async reset() {
    await resetDatabase();
    await seed();
  },
  'create-admin': createAdmin,
  query: runExample,
};

const [commandName, ...commandArguments] = process.argv.slice(2);

try {
  if (!Object.hasOwn(COMMANDS, commandName ?? '')) {
    throw new Error(`Unknown command. Available: ${Object.keys(COMMANDS).join(', ')}`);
  }
  await COMMANDS[commandName](...commandArguments);
} catch (error) {
  // When PostgreSQL is not running, the message is empty and only the code explains it
  console.error(`Failed: ${error.message || error.code}`);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
