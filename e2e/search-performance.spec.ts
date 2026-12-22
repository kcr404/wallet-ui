import { expect, test } from '@playwright/test';
import { hundredCards, openWith } from './helpers';

test.describe('Search with 100 cards', () => {
  test('the filtered list commits within 100 ms of each keystroke (4x CPU throttle) @must @REQ-056', async ({ page, browserName }) => {
    await openWith(page, hundredCards());
    await expect(page.getByTestId('card-tile')).toHaveCount(100);

    if (browserName === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }

    // Measure keydown → the list's DOM mutation that reflects the new query,
    // using performance marks inside the page.
    await page.evaluate(() => {
      const w = window as unknown as { __durations: number[] };
      w.__durations = [];
      let pending = false;
      const input = document.getElementById('wallet-search')!;
      input.addEventListener(
        'keydown',
        () => {
          performance.mark('keystroke');
          pending = true;
        },
        true,
      );
      const main = document.querySelector('main')!;
      new MutationObserver(() => {
        if (!pending) return;
        pending = false;
        performance.mark('list-commit');
        const m = performance.measure('search', 'keystroke', 'list-commit');
        w.__durations.push(m.duration);
      }).observe(main, { childList: true, subtree: true });
    });

    const search = page.getByLabel('Search');
    await search.focus();
    // Each of these keystrokes changes which cards match.
    for (const [key, expected] of [
      ['C', 100],
      ['a', 100],
      ['r', 100],
      ['d', 100],
      [' ', 100],
      ['9', 11],
      ['9', 1],
    ] as const) {
      const before = await page.evaluate(() => (window as unknown as { __durations: number[] }).__durations.length);
      await page.keyboard.press(key === ' ' ? 'Space' : key);
      await expect(page.getByTestId('card-tile')).toHaveCount(expected);
      if (expected !== 100) {
        await expect.poll(() => page.evaluate(() => (window as unknown as { __durations: number[] }).__durations.length)).toBeGreaterThan(before);
      }
    }
    const durations = await page.evaluate(() => (window as unknown as { __durations: number[] }).__durations);
    expect(durations.length).toBeGreaterThanOrEqual(2);
    for (const d of durations) expect(d).toBeLessThan(100);
  });

  test('typing 30 characters rapidly drops none @must @REQ-056', async ({ page, browserName }) => {
    await openWith(page, hundredCards());
    await expect(page.getByTestId('card-tile')).toHaveCount(100);
    if (browserName === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    const text = 'northwind bank fresh fields 12';
    expect(text).toHaveLength(30);
    const search = page.getByLabel('Search');
    await search.focus();
    await page.keyboard.type(text, { delay: 0 });
    await expect(search).toHaveValue(text);
    await expect(page.getByText('No cards match')).toBeVisible();
  });
});
