import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 20000,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3100",
    url: baseURL,
    env: { RESEND_API_KEY: "", MAIL_DISABLED: "true" },
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 960 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 } } },
  ],
});
