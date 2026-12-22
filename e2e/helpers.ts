import { expect, type ConsoleMessage, type Page, type Request } from '@playwright/test';

/** The localStorage key the card repository uses. */
export const STORAGE_KEY = 'card-wallet';

export const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** Every card route: /cards/<uuid> or /cards/<uuid>/edit. /cards/new is the Add screen. */
export const CARD_ROUTE = new RegExp(`^/cards/${UUID}(/edit)?$`);

export const paymentCard = {
  id: '6f1c2a5e-8d0b-4c3e-9a7f-2b4d6e8f0a1c',
  type: 'payment',
  nickname: 'Everyday debit',
  issuer: 'Northwind Bank',
  colour: 'navy',
  note: null,
  kind: 'debit',
  network: 'visa',
  last4: '4821',
  expiryMonth: 9,
  expiryYear: 2030,
  nameOnCard: 'A Shopper',
  createdAt: '2026-01-12T14:42:00.000Z',
  updatedAt: '2026-01-13T00:42:00.000Z',
};

export const loyaltyCard = {
  id: 'b095777d-e171-4b3a-8cfa-e4f57f1683ba',
  type: 'loyalty',
  nickname: 'Grocery points',
  issuer: 'Fresh Fields Market',
  colour: 'forest',
  note: 'Show at the till',
  loyaltyNumber: 'FFM-2231-8890',
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-01-10T09:00:00.000Z',
};

/** 100 valid cards, half payment and half loyalty, as the Lighthouse seed script writes them. */
export function hundredCards() {
  return Array.from({ length: 100 }, (_, i) => {
    const hex = i.toString(16).padStart(12, '0');
    const createdAt = new Date(Date.UTC(2026, 0, 1) + i * 3600_000).toISOString();
    const base = {
      id: `00000000-0000-4000-8000-${hex}`,
      nickname: `Card ${i + 1}`,
      issuer: i % 2 ? 'Northwind Bank' : 'Fresh Fields Market',
      colour: 'forest',
      note: null,
      createdAt,
      updatedAt: createdAt,
    };
    return i % 2
      ? { ...base, type: 'payment', kind: 'debit', network: 'visa', last4: String(1000 + i), expiryMonth: (i % 12) + 1, expiryYear: 2030, nameOnCard: null }
      : { ...base, type: 'loyalty', loyaltyNumber: `FFM-${1000 + i}` };
  });
}

/** Writes a version-1 wallet before any app script runs, then opens `path`. */
export async function openWith(page: Page, cards: object[], path = '/') {
  await page.goto('/404-seed-page');
  await page.evaluate(
    ([key, doc]) => window.localStorage.setItem(key, doc),
    [STORAGE_KEY, JSON.stringify({ version: 1, cards })] as const,
  );
  await page.goto(path);
}

export async function storedWallet(page: Page): Promise<{ version: number; cards: Record<string, unknown>[] } | null> {
  const raw = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function fillPaymentForm(page: Page, values: { nickname?: string; issuer?: string; last4?: string; expiry?: string } = {}) {
  await page.getByLabel('Nickname').fill(values.nickname ?? 'Travel card');
  await page.getByLabel('Bank or store').fill(values.issuer ?? 'Harbour Credit Union');
  await page.getByRole('radio', { name: 'Credit' }).check({ force: true });
  await page.getByRole('radio', { name: 'Mastercard' }).check({ force: true });
  await page.getByLabel('Last 4 digits').fill(values.last4 ?? '7730');
  await page.getByLabel(/Expiry/).fill(values.expiry ?? '03/29');
}

/** The polite toast live region (not the per-screen "Loading…" status). */
export const toast = (page: Page) => page.locator('[role="status"][aria-live="polite"]');

/**
 * Records every request and console message from the moment it is called.
 * Requests for the app's own static assets (same origin, GET, under /assets
 * or the html shell/favicon) are separated from anything else.
 */
export function recordTraffic(page: Page) {
  const requests: Request[] = [];
  const consoleMessages: ConsoleMessage[] = [];
  const pageErrors: Error[] = [];
  page.on('request', (r) => requests.push(r));
  page.on('console', (m) => consoleMessages.push(m));
  page.on('pageerror', (e) => pageErrors.push(e));
  const origin = new URL(page.url() === 'about:blank' ? 'http://localhost' : page.url()).origin;
  return {
    requests,
    consoleMessages,
    pageErrors,
    /** Requests that are not a same-origin GET of the app shell or a static asset. */
    nonAssetRequests() {
      return requests.filter((r) => {
        const url = new URL(r.url());
        const isAsset =
          url.origin === origin &&
          r.method() === 'GET' &&
          (r.resourceType() === 'document' || /^\/(assets\/|favicon\.svg$)/.test(url.pathname));
        return !isAsset;
      });
    },
  };
}

/** Asserts none of the given card values occur in any recorded string. */
export function expectNoneContain(haystacks: string[], values: string[]) {
  for (const text of haystacks) {
    for (const value of values) expect(text, `"${text}" leaks "${value}"`).not.toContain(value);
  }
}
