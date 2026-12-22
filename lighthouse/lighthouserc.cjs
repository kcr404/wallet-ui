/**
 * Lighthouse CI: production build, mobile form factor, simulated 4G throttling.
 * Fails if Time to Interactive exceeds 2 s, for an empty wallet (/) and for a
 * wallet seeded with 100 cards (/#seeded, see seed-wallet.cjs).
 */
const PORT = process.env.LHCI_PORT || '4173';
const BASE = `http://localhost:${PORT}`;

module.exports = {
  ci: {
    collect: {
      // LHCI_EXTERNAL_SERVER=1: audit a `vite preview` you started yourself.
      ...(process.env.LHCI_EXTERNAL_SERVER
        ? {}
        : {
            startServerCommand: `npx vite preview --port ${PORT} --strictPort`,
            startServerReadyPattern: 'Local',
          }),
      url: [`${BASE}/`, `${BASE}/#seeded`],
      numberOfRuns: 3,
      puppeteerScript: './lighthouse/seed-wallet.cjs',
      // With a puppeteerScript, LHCI launches Chrome through puppeteer and ignores chromeFlags.
      puppeteerLaunchOptions: { args: ['--no-sandbox', '--headless=new'] },
      settings: {
        formFactor: 'mobile',
        throttlingMethod: 'simulate',
        // Keep the seeded localStorage between the puppeteer script and the audit.
        disableStorageReset: true,
        onlyCategories: ['performance', 'accessibility'],
      },
    },
    assert: {
      assertions: {
        interactive: ['error', { maxNumericValue: 2000, aggregationMethod: 'median-run' }],
        'categories:accessibility': ['error', { minScore: 1 }],
      },
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
};
