import path from "node:path"
import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: path.resolve(import.meta.dirname, "e2e"),
  outputDir: path.resolve(import.meta.dirname, "../test-results-dsh-we"),
  fullyParallel: true,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 20_000 },
  workers: 4,
  use: {
    baseURL: "http://localhost:5175",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1366, height: 900 },
        // Optional: PW_CHANNEL=chrome runs against an installed Chrome instead of
        // the Playwright-bundled Chromium (default when the env var is unset).
        ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
      },
    },
  ],
  webServer: {
    command: "node ../node_modules/vite/bin/vite.js --config vite.config.ts --port 5175 --strictPort",
    cwd: path.resolve(import.meta.dirname),
    url: "http://localhost:5175",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
