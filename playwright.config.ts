import { defineConfig, devices } from "@playwright/test";
const publishedURL = process.env.PRESENTATION_URL;
const localURL = "http://127.0.0.1:5173/";
const device = process.env.WIND_E2E_DEVICE;
const iphone = device === "iphone";
const profile = iphone ? devices["iPhone 13"] : device === "android" ? devices["Pixel 7"] : undefined;

export default defineConfig({
  testDir: "./tests",
  // The legacy UI suites remain in the repository as coverage of the old
  // interface. The active suites exercise the corresponding MVP entry points.
  testMatch: ["mvp-*.spec.ts", "personal-finance.spec.ts", "presentation.spec.ts"],
  // These scenarios mock a same-origin backend. GitHub Pages deliberately
  // never requests one, so exercise them against the local compiled app.
  testIgnore: publishedURL ? ["mvp-ai-diagnostics.spec.ts"] : [],
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: publishedURL || localURL,
    viewport: { width: 1440, height: 900 },
    ...profile,
    launchOptions: iphone ? {} : {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (process.env.PLAYWRIGHT_BUNDLED_BROWSER ? undefined : "/usr/bin/chromium"),
      args: ["--no-sandbox"],
    },
  },
  webServer: publishedURL ? undefined : {
    command: process.env.E2E_BUILD
      ? "npm run preview -- --port 5173 --strictPort"
      : "npm run dev -- --port 5173 --strictPort",
    url: localURL,
    reuseExistingServer: !process.env.CI,
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
