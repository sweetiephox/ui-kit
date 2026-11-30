import { defineConfig, devices } from "@playwright/test"

/**
 * The browser suite runs against the production build `npm run serve` makes
 * (the nonce CSP, the standalone server), on :3000 by default. E2E_PORT and
 * E2E_DIST_DIR serve it elsewhere, beside a running dev server or a second
 * checkout: the same build and start, on that port, from that directory.
 */
const PORT = Number(process.env.E2E_PORT || 3000)
const DIST = process.env.E2E_DIST_DIR || ".next-serve"
const CI = !!process.env.CI

const serve =
  PORT === 3000 && DIST === ".next-serve"
    ? "npm run serve"
    : [
        `NEXT_DIST_DIR=${DIST} npx next build`,
        `cp -R ${DIST}/static ${DIST}/standalone/${DIST}/`,
        `cp -R public ${DIST}/standalone/`,
        `cd ${DIST}/standalone`,
        `SHOWCASE_MOCK=1 BACKEND_URL=http://127.0.0.1:${PORT}/mock-backend PORT=${PORT} HOSTNAME=127.0.0.1 node server.js`,
      ].join(" && ")

export default defineConfig({
  testDir: "e2e",
  // axe over a long page under load needs more than the default 30 s.
  timeout: 90_000,
  // One worker on CI: parallel axe runs on a small runner time out.
  workers: CI ? 1 : undefined,
  forbidOnly: CI,
  reporter: CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Kept for a failed test only (CI uploads test-results/).
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: serve,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI,
    // The production build comes first.
    timeout: 300_000,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
})
