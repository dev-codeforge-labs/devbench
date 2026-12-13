import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4300';
const serve = 'node scripts/serve-e2e.mjs';

export default defineConfig({
  testDir: './e2e',
  // Concurrent browser workers can exhaust resources during page setup on Windows hosts.
  workers: process.platform === 'win32' ? 1 : undefined,
  use: { baseURL },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    {
      name: 'firefox',
      testIgnore: '**/core/offline.spec.ts',
      use: { browserName: 'firefox' },
    },
  ],
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: {
    command: existsSync('dist/devbench/browser/index.html') ? serve : `npm run build && ${serve}`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
