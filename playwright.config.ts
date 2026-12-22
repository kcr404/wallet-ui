import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end acceptance suite. It runs against the production build served by
 * `vite preview`, so the CSP meta tag, console stripping and the single bundle
 * are what is tested.
 *
 * Environment:
 *   E2E_PORT       port for vite preview (default 4317)
 *   E2E_BROWSERS   comma list of projects to run (default: all three)
 *   CHROME_PATH    optional Chromium/Chrome executable for the chromium project
 *   E2E_BASE_URL   test an already running server (skips webServer), e.g. a
 *                  device-cloud tunnel for the latest two Chrome/Edge/Firefox/Safari
 */
const PORT = Number(process.env.E2E_PORT || 4317);
const BASE_URL = process.env.E2E_BASE_URL || `http://localhost:${PORT}`;
const chromePath = process.env.CHROME_PATH;

const allProjects = [
  {
    name: 'chromium',
    use: { ...devices['Desktop Chrome'], ...(chromePath ? { launchOptions: { executablePath: chromePath } } : {}) },
  },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
];

const wanted = process.env.E2E_BROWSERS?.split(',').map((s) => s.trim());

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e-results.json' }]],
  use: { baseURL: BASE_URL, trace: 'retain-on-failure' },
  projects: wanted ? allProjects.filter((p) => wanted.includes(p.name)) : allProjects,
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx vite preview --port ${PORT} --strictPort`,
        url: BASE_URL,
        reuseExistingServer: false,
        timeout: 30_000,
      },
});
