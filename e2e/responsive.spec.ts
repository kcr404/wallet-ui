import { expect, test, type Page } from '@playwright/test';
import { hundredCards, loyaltyCard, openWith, paymentCard } from './helpers';

async function expectNoHorizontalScroll(page: Page, label: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${label}: scrollWidth ${scrollWidth} > clientWidth ${clientWidth}`).toBeLessThanOrEqual(clientWidth);
}

const columnCount = (page: Page) =>
  page.getByTestId('card-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length);

test.describe('Responsive layout', () => {
  test('no horizontal scrolling at 320 px on any screen or dialog @must @REQ-053', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/');
    await expect(page.getByText('No cards yet')).toBeVisible();
    await expectNoHorizontalScroll(page, 'empty wallet');

    await openWith(page, [paymentCard, loyaltyCard, ...hundredCards().slice(0, 4)]);
    await expect(page.getByTestId('card-tile').first()).toBeVisible();
    await expectNoHorizontalScroll(page, 'wallet');
    await page.getByLabel('Search').fill('nothing matches this');
    await expect(page.getByText('No cards match')).toBeVisible();
    await expectNoHorizontalScroll(page, 'no results');

    await page.goto('/cards/new');
    await expectNoHorizontalScroll(page, 'add');
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(page.getByLabel('Nickname')).toHaveAttribute('aria-invalid', 'true');
    await expectNoHorizontalScroll(page, 'add with errors');
    await page.getByRole('radio', { name: 'Loyalty' }).check({ force: true });
    await expectNoHorizontalScroll(page, 'add loyalty');

    for (const card of [paymentCard, loyaltyCard]) {
      await page.goto(`/cards/${card.id}`);
      await expect(page.getByRole('heading', { level: 1, name: card.nickname })).toBeVisible();
      await expectNoHorizontalScroll(page, `details ${card.type}`);
    }
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoHorizontalScroll(page, 'delete dialog');

    await page.goto(`/cards/${paymentCard.id}/edit`);
    await expect(page.getByLabel('Nickname')).toHaveValue(paymentCard.nickname);
    await expectNoHorizontalScroll(page, 'edit');

    await page.goto('/cards/nope');
    await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible();
    await expectNoHorizontalScroll(page, 'not found');

    await page.evaluate(() => window.localStorage.setItem('card-wallet', '{broken'));
    await page.goto('/');
    await page.getByRole('button', { name: 'Reset wallet' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoHorizontalScroll(page, 'reset dialog');
  });

  for (const [width, columns] of [
    [320, 1],
    [639, 1],
    [640, 2],
    [1023, 2],
    [1024, 3],
  ] as const) {
    test(`at ${width} px the card list shows ${columns} column(s) @must @REQ-053`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openWith(page, hundredCards().slice(0, 6));
      await expect(page.getByTestId('card-tile')).toHaveCount(6);
      expect(await columnCount(page)).toBe(columns);
    });
  }
});
