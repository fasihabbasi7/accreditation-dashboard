import "dotenv/config";
import { defineConfig } from "@playwright/test";
// Run against a started server:  npm run build && npm start   then   npm run test:e2e
export default defineConfig({
  testDir: "tests/e2e", workers: 1, retries: 0, timeout: 30_000, fullyParallel: false,
  globalSetup: "./tests/e2e/global-setup.ts",
  reporter: [["list"], ["json", { outputFile: process.env.RESULT_FILE ?? "test-results/results.json" }]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000", viewport: { width: 1360, height: 850 }, locale: "en-GB", timezoneId: "Asia/Karachi",
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
});
