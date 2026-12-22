import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loyaltyCard, openWith, paymentCard, storedWallet, toast } from './helpers';

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

async function expectNoAxeViolations(page: Page) {
  // Scan the settled state, not a dialog half-way through its fade-in.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/** Presses Tab until the focused element matches, failing after `max` presses. */
async function tabTo(page: Page, matches: (el: { role: string; name: string; tag: string; type: string }) => boolean, max = 40) {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const el = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      const labelled = a?.id ? document.querySelector(`label[for="${a.id}"]`)?.textContent : null;
      return {
        role: a?.getAttribute('role') ?? '',
        name: (a?.getAttribute('aria-label') || labelled || a?.closest('label')?.textContent || a?.textContent || '').trim(),
        tag: a?.tagName.toLowerCase() ?? '',
        type: (a as HTMLInputElement | null)?.type ?? '',
      };
    });
    if (matches(el)) return el;
  }
  throw new Error('Focus never reached the expected element');
}

const focusedName = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');

test.describe('Accessibility (WCAG 2.2 AA)', () => {
  test('axe reports no violations on every screen and dialog @must @REQ-054', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('No cards yet')).toBeVisible();
    await expectNoAxeViolations(page);

    await openWith(page, [paymentCard, loyaltyCard]);
    await expect(page.getByTestId('card-tile')).toHaveCount(2);
    await expectNoAxeViolations(page);
    await page.getByLabel('Search').fill('zzz');
    await expect(page.getByText('No cards match')).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto('/cards/new');
    await expectNoAxeViolations(page);
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(page.getByLabel('Nickname')).toHaveAttribute('aria-invalid', 'true');
    await expectNoAxeViolations(page);

    await page.goto(`/cards/${loyaltyCard.id}`);
    await expect(page.getByRole('button', { name: 'Copy number' })).toBeVisible();
    await expectNoAxeViolations(page);
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto(`/cards/${paymentCard.id}/edit`);
    await expect(page.getByLabel('Nickname')).toHaveValue(paymentCard.nickname);
    await expectNoAxeViolations(page);
    await page.getByLabel('Nickname').fill('Changed');
    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto('/cards/does-not-exist');
    await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible();
    await expectNoAxeViolations(page);

    // Unreadable wallet + reset dialog.
    await page.evaluate(() => window.localStorage.setItem('card-wallet', '{broken'));
    await page.goto('/');
    await expect(page.getByText('Couldn’t load your cards')).toBeVisible();
    await expectNoAxeViolations(page);
    await page.getByRole('button', { name: 'Reset wallet' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('every form input has a programmatic label @must @REQ-054', async ({ page }) => {
    for (const setup of [
      async () => page.goto('/cards/new'),
      async () => page.getByRole('radio', { name: 'Loyalty' }).check({ force: true }),
      async () => openWith(page, [paymentCard], '/'),
      async () => page.goto(`/cards/${paymentCard.id}/edit`),
    ]) {
      await setup();
      await expect(page.locator('main input, main textarea').first()).toBeVisible();
      const unlabelled = await page.locator('input, textarea, select').evaluateAll((els) =>
        els
          .filter((el) => (el as HTMLInputElement).type !== 'hidden')
          .filter((el) => {
            const input = el as HTMLInputElement;
            const hasLabel = (input.labels?.length ?? 0) > 0 && Array.from(input.labels!).some((l) => l.textContent?.trim());
            return !hasLabel && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby');
          })
          .map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(unlabelled).toEqual([]);
    }
  });

  test('validation errors are announced: role=alert, aria-invalid and aria-describedby @must @REQ-054', async ({ page }) => {
    await page.goto('/cards/new');
    const nickname = page.getByLabel('Nickname');
    await nickname.focus();
    await page.keyboard.press('Tab');
    await expect(nickname).toHaveAttribute('aria-invalid', 'true');
    const describedBy = (await nickname.getAttribute('aria-describedby')) ?? '';
    const error = page.locator('#card-nickname-error');
    expect(describedBy.split(' ')).toContain('card-nickname-error');
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(error).toHaveText(/Enter a nickname/);
    await expect(nickname).toHaveAccessibleDescription(/Enter a nickname/);

    // On save, focus moves to the first invalid field.
    await page.getByLabel('Nickname').fill('Ok');
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(page.getByLabel('Bank or store')).toBeFocused();
  });

  test('adding a card works with the keyboard only @must @REQ-054', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('No cards yet')).toBeVisible();
    await tabTo(page, (el) => el.tag === 'a' && /Add card/.test(el.name));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Add a card' })).toBeVisible();

    // Card type radio group: Payment is the default.
    await tabTo(page, (el) => el.type === 'text' && el.name.startsWith('Nickname'));
    await page.keyboard.type('Keyboard card');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Keyboard Bank');
    await tabTo(page, (el) => el.type === 'radio' && el.name === 'Credit');
    await page.keyboard.press('Space');
    await tabTo(page, (el) => el.type === 'radio' && el.name === 'Visa');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await tabTo(page, (el) => el.name.startsWith('Last 4'));
    await page.keyboard.type('1234');
    await tabTo(page, (el) => el.name.startsWith('Expiry'));
    await page.keyboard.type('12/30');
    await tabTo(page, (el) => el.tag === 'button' && el.name === 'Save card');
    await page.keyboard.press('Enter');

    await expect(toast(page)).toContainText('Card saved');
    const stored = (await storedWallet(page))?.cards ?? [];
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ nickname: 'Keyboard card', issuer: 'Keyboard Bank', kind: 'credit', last4: '1234' });
  });

  test('editing a card works with the keyboard only @must @REQ-054', async ({ page }) => {
    await openWith(page, [paymentCard]);
    await tabTo(page, (el) => el.tag === 'a' && el.name.includes(paymentCard.nickname));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: paymentCard.nickname })).toBeVisible();
    await tabTo(page, (el) => el.tag === 'a' && el.name === 'Edit');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: /^Edit/ })).toBeVisible();
    await tabTo(page, (el) => el.name.startsWith('Nickname'));
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Keyboard edit');
    await tabTo(page, (el) => el.tag === 'button' && el.name === 'Save changes');
    await page.keyboard.press('Enter');
    await expect(toast(page)).toContainText('Changes saved');
    await expect(page.getByRole('heading', { level: 1, name: 'Keyboard edit' })).toBeVisible();
  });

  test('deleting a card works with the keyboard only; Tab wraps in the dialog and focus returns to Delete @must @REQ-054', async ({
    page,
  }) => {
    await openWith(page, [paymentCard, loyaltyCard], `/cards/${paymentCard.id}`);
    await expect(page.getByRole('heading', { level: 1, name: paymentCard.nickname })).toBeVisible();
    await tabTo(page, (el) => el.tag === 'button' && el.name === 'Delete');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('alertdialog', { name: 'Delete this card?' });
    await expect(dialog).toBeVisible();
    expect(await focusedName(page)).toBe('Cancel');

    // Focus stays in the dialog both ways.
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }

    // Escape closes and focus returns to Delete.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Delete' })).toBeFocused();

    // Cancel closes and focus returns to Delete.
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Enter'); // Cancel has initial focus
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Delete' })).toBeFocused();

    // Confirm.
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await tabTo(page, (el) => el.tag === 'button' && el.name === 'Delete card', 5);
    await page.keyboard.press('Enter');
    await expect(toast(page)).toContainText('Card deleted');
    await expect(page.getByTestId('card-tile')).toHaveCount(1);
  });
});
