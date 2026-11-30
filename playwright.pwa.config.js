import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/pwa',
  outputDir: './test-results-pwa',
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: 'http://127.0.0.1:4180/ucenje-crk/',
    channel: process.platform==='win32'?'msedge':undefined,
    viewport: {width:1024,height:768},
    trace:'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && node scripts/serve-pwa.mjs',
    url: 'http://127.0.0.1:4180/ucenje-crk/',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
