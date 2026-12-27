import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { afterEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';

const SERVER_FILE = new URL('../../src/server.js', import.meta.url).pathname;
const PORT = 30_000 + (process.pid % 2_000);

let child;
afterEach(() => child?.kill('SIGKILL'));

/** Starts the real program, not createApp(). Returns everything it writes. */
function startServer(variables = {}) {
  child = spawn(process.execPath, [SERVER_FILE], {
    env: {
      ...process.env,
      DATABASE_URL: env.databaseUrl,
      PORT: String(PORT),
      LOG_LEVEL: 'info',
      JOBS_ENABLED: 'false',
      ...variables,
    },
  });
  const output = { text: '' };
  child.stdout.on('data', (chunk) => (output.text += chunk));
  child.stderr.on('data', (chunk) => (output.text += chunk));
  return output;
}

// Windows has no signals: there a program is always stopped at once
describe.skipIf(process.platform === 'win32')('the server process', () => {
  it('starts, answers and closes everything after a stop command', async () => {
    const output = startServer();
    await expect.poll(() => output.text, { timeout: 4000 }).toContain('Server started');

    const response = await fetch(`http://127.0.0.1:${PORT}/api/v1/ready`);
    expect(response.status).toBe(200);
    await response.arrayBuffer();

    child.kill('SIGTERM');
    const [exitCode] = await once(child, 'exit');
    expect(exitCode).toBe(0);
    expect(output.text).toContain('Shutdown completed');
  });

  it('does not start with a wrong setting and does not print its value', async () => {
    const output = startServer({ JWT_SECRET: 'too-short' });
    const [exitCode] = await once(child, 'exit');

    expect(exitCode).not.toBe(0);
    expect(output.text).toContain('JWT_SECRET');
    expect(output.text).not.toContain('too-short');
  });
});
