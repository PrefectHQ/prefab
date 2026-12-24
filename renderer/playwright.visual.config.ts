import { defineConfig } from "@playwright/test";

// Visual regression tests: screenshots of every docs preview, uploaded to visualtests.dev by
// .github/workflows/visual-tests.yml. Run locally with `npm run test:visual`.
export default defineConfig({
  testDir: "./visual",
  fullyParallel: true,
  workers: process.env.CI ? 4 : undefined,
  use: {
    baseURL: "http://127.0.0.1:3350",
    viewport: { width: 680, height: 200 },
    deviceScaleFactor: 1,
    timezoneId: "UTC",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 3350",
    url: "http://127.0.0.1:3350",
    reuseExistingServer: !process.env.CI,
  },
});
