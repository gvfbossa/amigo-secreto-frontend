import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120000,
  reporter: [['list'], ['json', { outputFile: 'tests/artifacts/e2e-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4300',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      executablePath: process.env['CHROME_BIN'] || '/usr/bin/google-chrome',
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    },
    // Private responses/passwords/cookies/CSRF must never enter traces or videos.
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  webServer: {
    command: 'python3 tests/support/start-test-stack.py',
    url: 'http://127.0.0.1:4300',
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 35000 },
    timeout: 90000,
  },
});
