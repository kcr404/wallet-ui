import { expect, test } from '@playwright/test';
import { fillPaymentForm, toast } from './helpers';

const PAYLOAD = '<img src=x onerror=alert(1)>';

test('a nickname of <img src=x onerror=alert(1)> displays literally and runs no script @must @REQ-058', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', async (d) => {
    dialogs.push(d.message());
    await d.dismiss();
  });

  await page.goto('/cards/new');
  await fillPaymentForm(page, { nickname: PAYLOAD });
  // The live preview shows it as text.
  await expect(page.getByTestId('card-preview')).toContainText(PAYLOAD);
  await page.getByRole('button', { name: 'Save card' }).click();
  await expect(toast(page)).toContainText('Card saved');

  const tile = page.getByTestId('card-tile');
  await expect(tile).toContainText(PAYLOAD);
  await tile.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PAYLOAD);

  // No element was created from the text.
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await page.waitForTimeout(200);
  expect(dialogs).toEqual([]);
});
