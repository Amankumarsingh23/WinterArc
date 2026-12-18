import { defineConfig, devices } from '@playwright/test'
const base = process.env.PAGES_BASE || '/WinterArc/'
// Set ATLAS_E2E_PORT when another preview already holds the usual port.
const origin = 'http://127.0.0.1:' + (process.env.ATLAS_E2E_PORT || '4195')
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  use: { baseURL: origin + base, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'npm run build && npm run preview -- --host 127.0.0.1 --strictPort --port ' +
      new URL(origin).port,
    url: origin + base,
    env: { PAGES_BASE: base },
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
})
