/**
 * Runs before each Lighthouse audit. For URLs ending in #seeded it writes a
 * version-1 wallet with 100 cards to localStorage; otherwise it clears it.
 */
function makeCards(count) {
  const cards = [];
  for (let i = 0; i < count; i += 1) {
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
    cards.push(
      i % 2
        ? {
            ...base,
            type: 'payment',
            kind: 'debit',
            network: 'visa',
            last4: String(1000 + i),
            expiryMonth: (i % 12) + 1,
            expiryYear: 2028,
            nameOnCard: null,
          }
        : { ...base, type: 'loyalty', loyaltyNumber: `FFM-${1000 + i}` },
    );
  }
  return { version: 1, cards };
}

module.exports = async (browser, context) => {
  const page = await browser.newPage();
  const url = new URL(context.url);
  await page.goto(url.origin);
  const doc = url.hash === '#seeded' ? JSON.stringify(makeCards(100)) : null;
  await page.evaluate((value) => {
    if (value) window.localStorage.setItem('card-wallet', value);
    else window.localStorage.removeItem('card-wallet');
  }, doc);
  await page.close();
};
