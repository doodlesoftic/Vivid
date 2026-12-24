import { defineConfig, devices } from "@playwright/test";
import fs from "fs";
import path from "path";

// Load .env.test.local if present
const envTestPath = path.resolve(process.cwd(), ".env.test.local");
if (fs.existsSync(envTestPath)) {
  const lines = fs.readFileSync(envTestPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

// HARD SAFETY GUARD: Never run automated QA against production!
const PROD_REF = "dzhujvyycmancmxcixuj";
const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
if (!supaUrl) {
  throw new Error(
    "SAFETY ABORT: .env.test.local is missing NEXT_PUBLIC_SUPABASE_URL. Refusing to run Playwright."
  );
}
if (supaUrl.includes(PROD_REF)) {
  throw new Error(
    `SAFETY ABORT: NEXT_PUBLIC_SUPABASE_URL points to PRODUCTION (${PROD_REF}). Point .env.test.local to your staging project!`
  );
}

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    { name: "chromium-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "chromium-1024", use: { ...devices["Desktop Chrome"], viewport: { width: 1024, height: 768 } } },
    { name: "chromium-768", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } } },
    { name: "chromium-375", use: { ...devices["iPhone 13"], viewport: { width: 375, height: 812 } } },
    { name: "webkit-1440", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
    { name: "webkit-375", use: { ...devices["iPhone 13"], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command: "npx next dev --port 3100",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    env: {
      ...process.env,
      PORT: "3100",
    },
    timeout: 120_000,
  },
});
