import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: true,
  workers: 4,
  use: { screenshot: 'only-on-failure', channel: 'chrome', baseURL: 'http://127.0.0.1:4173', launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] } },
  webServer: { command: 'npx vite build && npm run preview -- --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
});
