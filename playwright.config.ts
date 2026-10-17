import { defineConfig } from "@playwright/test";

// Two kinds of tests share one runner:
// - "unit": pure Node tests of store.js (no browser, no page fixture), run once.
// - "desktop" / "mobile": page-level flows against the static site.
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3303",
    channel: "chrome",
    reducedMotion: "reduce",
  },
  projects: [
    { name: "unit", testMatch: /unit\/.*\.spec\.ts$/ },
    {
      name: "desktop",
      testMatch: /e2e\/.*\.spec\.ts$/,
      use: { viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "mobile",
      testMatch: /e2e\/.*\.spec\.ts$/,
      use: { viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: "http://127.0.0.1:3303",
        reuseExistingServer: true,
      },
});
