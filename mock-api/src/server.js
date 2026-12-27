import { createMockApi } from './app.js';
import { loadConfig } from './config.js';

const { port, ...options } = loadConfig();

const server = createMockApi(options).listen(port, (error) => {
  if (error) {
    console.error(`Mock API failed to start: ${error.message}`);
    process.exit(1);
  }
  console.log(`Mock API: http://localhost:${port}, failures: ${options.failureMode}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
