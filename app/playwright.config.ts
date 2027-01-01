import { defineConfig } from '@playwright/test'

// "npm run test:screens" builds the website and walks through it in Chrome. With WEBSITE it tests one that already runs.
// It is the developer build, because only that one reports mistakes that would stop the app on a phone.
// iPhones use the engine of Safari. To test that as well: "npx playwright install webkit" once, then "npx playwright test".
const WEBSITE = process.env.WEBSITE ?? 'http://localhost:8082'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { baseURL: WEBSITE, locale: 'en-GB', timezoneId: 'Europe/London', screenshot: 'only-on-failure' },
  projects: [{ name: 'chrome', use: { channel: 'chrome' } }, { name: 'safari', use: { browserName: 'webkit' } }],
  webServer: process.env.WEBSITE ? undefined : { command: 'npm run build -- --dev --output-dir .expo/tests && npx sirv .expo/tests --single --quiet --port 8082', url: WEBSITE, timeout: 180_000, reuseExistingServer: true },
})
