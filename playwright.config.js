import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const preinstalled = '/opt/pw-browsers/chromium';
const executablePath = existsSync(preinstalled) ? preinstalled : undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  // On GitHub Actions, failures also become annotations (readable without the logs).
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    browserName: 'chromium',
    launchOptions: executablePath ? { executablePath } : {},
  },
});
