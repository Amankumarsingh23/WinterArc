import { defineConfig, devices } from '@playwright/test'
const base = process.env.PAGES_BASE || '/WinterArc/'
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  use: { baseURL: 'http://127.0.0.1:4195' + base, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'npm run build && npm run preview -- --host 127.0.0.1 --port 4195 --strictPort',
    url: 'http://127.0.0.1:4195' + base,
    env: { PAGES_BASE: base },
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
})
