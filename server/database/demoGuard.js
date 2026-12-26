import pg from 'pg';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

/**
 * Demo accounts have a password that is written in this repository, and a reset deletes
 * every table. Both are allowed only in a local development or test database.
 *
 * NODE_ENV alone is not enough: with a production DATABASE_URL in a local .env file it
 * would still say "development". So the address of the database is checked too.
 */
export function assertDemoDataAllowed({ nodeEnv, databaseUrl }) {
  // The client is never connected. It only shows where pg would really go,
  // because "?host=..." at the end of the address replaces the host at the beginning.
  const { host, database } = new pg.Client({ connectionString: databaseUrl });

  if (nodeEnv === 'production') {
    throw new Error('Demo data and reset are disabled when NODE_ENV is production');
  }
  if (!LOCAL_HOSTS.includes(host)) {
    throw new Error('Demo data and reset work only with a database on this computer');
  }
  if (!/_(dev|test)$/.test(database)) {
    throw new Error(
      'Demo data and reset need a database whose name ends with _dev or _test',
    );
  }
}
