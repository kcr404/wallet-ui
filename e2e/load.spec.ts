import { expect, test } from '@playwright/test';
import { hundredCards, openWith } from './helpers';

/**
 * Structural guards for the 2 s load budget. The authoritative check is
 * Lighthouse CI on simulated 4G (`npm run lhci`), run with an empty and a
 * 100-card wallet.
 */
test('the wallet loads one script, no fonts and no third-party resources, and renders 100 cards quickly @must @REQ-055', async ({
  page,
}) => {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  await openWith(page, hundredCards());
  await expect(page.getByTestId('card-tile')).toHaveCount(100);

  const origin = new URL(page.url()).origin;
  // Requests from the last load of / onwards (openWith first opens a seed page).
  const lastLoad = urls.map((u) => new URL(u).pathname).lastIndexOf('/');
  const loaded = urls.slice(lastLoad);
  for (const url of loaded) expect(new URL(url).origin).toBe(origin);
  expect(loaded.filter((u) => u.endsWith('.js'))).toHaveLength(1);
  expect(loaded.filter((u) => /\.(woff2?|ttf|otf)$/.test(u))).toEqual([]);

  const domInteractive = await page.evaluate(
    () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).domInteractive,
  );
  expect(domInteractive).toBeLessThan(2000);
});
