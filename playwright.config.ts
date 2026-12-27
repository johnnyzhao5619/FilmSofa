import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/ui', outputDir: 'dist/ui-results', timeout: 30000, workers: 4, fullyParallel: true, globalTimeout: 110000, reporter: 'line', expect: { timeout: 8000 },
  use: { baseURL: 'http://127.0.0.1:4183', viewport: { width: 1920, height: 1080 }, locale: 'zh-CN', trace: 'off', actionTimeout: 8000 },
  webServer: { command: 'node tools/serve.mjs', url: 'http://127.0.0.1:4183', reuseExistingServer: false },
});
