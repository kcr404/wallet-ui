import { expect, test } from '@playwright/test';
import {
  CARD_ROUTE,
  expectNoneContain,
  fillPaymentForm,
  loyaltyCard,
  openWith,
  paymentCard,
  recordTraffic,
  storedWallet,
  toast,
} from './helpers';

/** Adds a payment card, opens it, edits it and deletes it, asserting each success message. */
async function addViewEditDelete(page: import('@playwright/test').Page, visited: string[]) {
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
  });
  await page.getByRole('link', { name: /Add (a |your first )?card/i }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Add a card' })).toBeVisible();
  await fillPaymentForm(page, { nickname: 'Offline travel', issuer: 'Harbour Credit Union', last4: '7730' });
  await page.getByRole('button', { name: 'Save card' }).click();
  await expect(toast(page)).toContainText('Card saved');
  await expect(page.getByRole('heading', { level: 1, name: 'Your cards' })).toBeVisible();

  await page.getByRole('link', { name: /Offline travel/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Offline travel/ })).toBeVisible();
  // Client-side navigation does not fire framenavigated; record the URL directly.
  visited.push(new URL(page.url()).pathname);

  await page.getByRole('link', { name: 'Edit' }).click();
  visited.push(new URL(page.url()).pathname);
  await page.getByLabel('Nickname').fill('Offline trips');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(toast(page)).toContainText('Changes saved');
  await expect(page.getByRole('heading', { level: 1, name: /Offline trips/ })).toBeVisible();
  visited.push(new URL(page.url()).pathname);

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete card' }).click();
  await expect(toast(page)).toContainText('Card deleted');
  await expect(page.getByRole('heading', { level: 1, name: 'Your cards' })).toBeVisible();
}

const FIELD_VALUES = ['Offline travel', 'Offline trips', 'Harbour Credit Union', '7730', '03/29'];

test.describe('Browser-only app', () => {
  test('first visit with empty storage lands on the Wallet, no login @must @REQ-001 @REQ-002', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Your cards' })).toBeVisible();
    await expect(page.getByText('No cards yet')).toBeVisible();
    await expect(page.getByText(/sign in|log in|sign up|password/i)).toHaveCount(0);
    await expect(page.locator('input[type="password"], input[type="email"]')).toHaveCount(0);
  });

  test('add, edit and delete all succeed with the network disconnected @must @REQ-001', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Your cards' })).toBeVisible();
    await context.setOffline(true);
    await addViewEditDelete(page, []);
    expect((await storedWallet(page))?.cards).toEqual([]);
  });

  test('saving a payment card offline shows "Card saved" @must @REQ-001 @REQ-003', async ({ page, context }) => {
    await page.goto('/cards/new');
    await expect(page.getByRole('heading', { level: 1, name: 'Add a card' })).toBeVisible();
    await context.setOffline(true);
    await fillPaymentForm(page);
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(toast(page)).toContainText('Card saved');
    expect((await storedWallet(page))?.cards).toHaveLength(1);
  });

  test('add, view, edit and delete make no network request, no bank or wallet-provider call and no console leak @must @REQ-048 @REQ-001 @REQ-003', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Your cards' })).toBeVisible();
    const traffic = recordTraffic(page);
    const visited: string[] = [];
    await addViewEditDelete(page, visited);

    // Nothing but the app's own static assets is ever requested.
    expect(traffic.nonAssetRequests().map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
    const hosts = traffic.requests.map((r) => new URL(r.url()).hostname);
    for (const host of hosts) expect(host).toMatch(/^(localhost|127\.0\.0\.1)$/);
    expect(hosts.join(' ')).not.toMatch(/apple|google|pay|bank|stripe|plaid/i);

    // No console output (production strips console calls) and certainly no card values.
    expectNoneContain(
      traffic.consoleMessages.map((m) => m.text()),
      FIELD_VALUES,
    );
    expect(traffic.pageErrors).toEqual([]);

    // Every card route carries only the UUID.
    const cardRoutes = visited.filter((p) => p.startsWith('/cards/') && p !== '/cards/new');
    expect(cardRoutes.length).toBeGreaterThanOrEqual(3);
    for (const path of cardRoutes) expect(path).toMatch(CARD_ROUTE);
    expectNoneContain(visited, FIELD_VALUES.map((v) => v.replace(/ /g, '%20')).concat(FIELD_VALUES));
  });

  test('card tiles link to /cards/<uuid> only @must @REQ-048', async ({ page }) => {
    await openWith(page, [paymentCard, loyaltyCard]);
    const hrefs = await page.getByTestId('card-tile').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(hrefs).toHaveLength(2);
    for (const href of hrefs) expect(href).toMatch(CARD_ROUTE);
  });

  test('a thrown storage error during save sends nothing anywhere and logs no card values @must @REQ-048 @REQ-057', async ({ page }) => {
    await page.goto('/cards/new');
    await expect(page.getByRole('heading', { level: 1, name: 'Add a card' })).toBeVisible();
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      };
    });
    const traffic = recordTraffic(page);
    await fillPaymentForm(page, { nickname: 'Secret trip', issuer: 'Quiet Bank', last4: '9134' });
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Couldn’t save this card' })).toBeVisible();
    expect(traffic.nonAssetRequests()).toEqual([]);
    expectNoneContain(traffic.consoleMessages.map((m) => m.text()), ['Secret trip', 'Quiet Bank', '9134']);
  });

  test('blocked storage (Safari private mode) shows the save failure state and keeps the values @must @REQ-057 @REQ-001', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const blocked = () => {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      };
      Storage.prototype.getItem = blocked;
      Storage.prototype.setItem = blocked;
    });
    const errors: Error[] = [];
    page.on('pageerror', (e) => errors.push(e));
    await page.goto('/');
    // A blocked read is an empty wallet, not a crash.
    await expect(page.getByText('No cards yet')).toBeVisible();
    await page.goto('/cards/new');
    await fillPaymentForm(page, { nickname: 'Private trip' });
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Couldn’t save this card' })).toBeVisible();
    await expect(page.getByLabel('Nickname')).toHaveValue('Private trip');
    await expect(page.getByRole('heading', { level: 1, name: 'Add a card' })).toBeVisible();
    await expect(toast(page)).not.toContainText('Card saved');
    expect(errors).toEqual([]);
  });

  test('a card saved in one browser does not appear in another @should @REQ-002', async ({ page, browser }) => {
    await page.goto('/cards/new');
    await fillPaymentForm(page, { nickname: 'Only here' });
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(toast(page)).toContainText('Card saved');

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto('/');
    await expect(otherPage.getByText('No cards yet')).toBeVisible();
    await expect(otherPage.getByText('Only here')).toHaveCount(0);
    await other.close();
  });

  test('after site data is cleared, reload shows the empty wallet @should @REQ-002', async ({ page, context }) => {
    await openWith(page, [paymentCard, loyaltyCard]);
    await expect(page.getByTestId('card-tile')).toHaveCount(2);
    await page.evaluate(() => window.localStorage.clear());
    await context.clearCookies();
    await page.reload();
    await expect(page.getByText('No cards yet')).toBeVisible();
    await expect(page.getByTestId('card-tile')).toHaveCount(0);
  });

  test('the only app storage is the card-wallet key, version 1 @must @REQ-001', async ({ page }) => {
    await page.goto('/cards/new');
    await fillPaymentForm(page);
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(toast(page)).toContainText('Card saved');
    const state = await page.evaluate(async () => ({
      keys: Object.keys(window.localStorage),
      session: window.sessionStorage.length,
      cookie: document.cookie,
      dbs: 'databases' in indexedDB ? (await indexedDB.databases()).length : 0,
    }));
    expect(state).toEqual({ keys: ['card-wallet'], session: 0, cookie: '', dbs: 0 });
    expect((await storedWallet(page))?.version).toBe(1);
  });

  test('the Add card screen never asks for the camera @should @REQ-004', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __mediaCalls: string[] };
      w.__mediaCalls = [];
      const md = navigator.mediaDevices;
      if (md) {
        md.getUserMedia = () => {
          w.__mediaCalls.push('getUserMedia');
          return Promise.reject(new DOMException('blocked', 'NotAllowedError'));
        };
        md.enumerateDevices = () => {
          w.__mediaCalls.push('enumerateDevices');
          return Promise.resolve([]);
        };
      }
      const q = navigator.permissions?.query?.bind(navigator.permissions);
      if (q) {
        navigator.permissions.query = (d) => {
          w.__mediaCalls.push(`permissions:${(d as { name: string }).name}`);
          return q(d);
        };
      }
    });
    await page.goto('/cards/new');
    await fillPaymentForm(page);
    await page.getByRole('radio', { name: 'Loyalty' }).check({ force: true });
    await page.getByLabel('Loyalty number').fill('FFM 2231');
    expect(await page.evaluate(() => (window as unknown as { __mediaCalls: string[] }).__mediaCalls)).toEqual([]);
    await expect(page.locator('video, input[capture], input[type="file"]')).toHaveCount(0);
  });

  test('loyalty card details render no barcode image, svg or canvas @should @REQ-004', async ({ page }) => {
    await openWith(page, [loyaltyCard], `/cards/${loyaltyCard.id}`);
    await expect(page.getByRole('heading', { level: 1, name: /Grocery points/ })).toBeVisible();
    await expect(page.getByTestId('loyalty-number')).toHaveText('FFM-2231-8890');
    await expect(page.locator('main img, main canvas')).toHaveCount(0);
    // The only SVGs are small decorative icons, never a barcode.
    const svgs = await page.locator('main svg').evaluateAll((els) =>
      els.map((el) => ({ hidden: el.getAttribute('aria-hidden'), w: el.getBoundingClientRect().width, rects: el.querySelectorAll('rect').length })),
    );
    for (const svg of svgs) {
      expect(svg.hidden).toBe('true');
      expect(svg.w).toBeLessThanOrEqual(32);
      expect(svg.rects).toBeLessThan(5);
    }
  });
});
