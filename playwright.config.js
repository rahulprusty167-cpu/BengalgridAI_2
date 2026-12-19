import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './src/__tests__',
  testMatch: /.*\.spec\.js/,
  timeout: 45000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    channel: 'chrome',
    headless: true,
    launchOptions: {
      args: ['--enable-precise-memory-info', '--use-gl=angle', '--use-angle=swiftshader'],
    },
  },
});
