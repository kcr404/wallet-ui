import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Card, CardInput } from '../domain/card';
import { STORAGE_KEY } from '../domain/card';
import { createMemoryRepository } from '../repository/memoryRepository';
import { paths } from '../routes/paths';
import { axeViolations, loyaltyCard, paymentCard, renderApp } from '../test/renderApp';

function makeCards(count: number): Card[] {
  return Array.from({ length: count }, (_, i) => {
    const createdAt = new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString();
    const base = {
      id: `00000000-0000-4000-8000-${i.toString(16).padStart(12, '0')}`,
      nickname: `Card ${i + 1}`,
      issuer: i % 2 ? 'Northwind Bank' : 'Fresh Fields Market',
      colour: 'forest',
      note: null,
      createdAt,
      updatedAt: createdAt,
    };
    return i % 2
      ? {
          ...base,
          type: 'payment' as const,
          kind: 'debit' as const,
          network: 'visa' as const,
          last4: String(1000 + i),
          expiryMonth: (i % 12) + 1,
          expiryYear: 2028,
          nameOnCard: null,
        }
      : { ...base, type: 'loyalty' as const, loyaltyNumber: `FFM-${1000 + i}` };
  });
}

const tiles = () => screen.queryAllByTestId('card-tile');
const tileNames = () => tiles().map((t) => within(t).getByText((_, el) => el?.className.includes('font-display') ?? false).textContent);
const loaded = () => screen.findByRole('heading', { level: 1, name: 'Your cards' });

async function renderWallet(cards: Card[]) {
  const result = renderApp('/', { cards });
  await loaded();
  if (cards.length) await screen.findAllByTestId('card-tile');
  else await screen.findByRole('heading', { name: 'No cards yet' });
  return result;
}

afterEach(() => {
  vi.useRealTimers();
});

/** A payment card's create/update input (no id or timestamps). */
function paymentInput(overrides: Partial<Extract<CardInput, { type: 'payment' }>> = {}): CardInput {
  if (paymentCard.type !== 'payment') throw new Error('sample must be a payment card');
  const { id, createdAt, updatedAt, ...input } = paymentCard;
  void id; void createdAt; void updatedAt;
  return { ...input, ...overrides };
}

describe('Wallet list', () => {
  it('lists cards newest first, and a card added later appears above', async () => {
    const repository = createMemoryRepository({ cards: [paymentCard] });
    const created = await repository.createCard({
      type: 'loyalty',
      nickname: 'Coffee stamps',
      issuer: 'Bean There',
      colour: 'navy',
      note: null,
      loyaltyNumber: 'BT-0001',
    });
    expect(created.status).toBe(201);
    renderApp('/', repository);
    await screen.findAllByTestId('card-tile');
    expect(tileNames()).toEqual(['Coffee stamps', 'Everyday debit']);
  });

  it('keeps an edited older card below newer cards (ordered by createdAt)', async () => {
    const repository = createMemoryRepository({ cards: [paymentCard, loyaltyCard] });
    expect((await repository.updateCard(paymentCard.id, paymentInput({ nickname: 'Renamed debit' }))).status).toBe(200);
    renderApp('/', repository);
    await screen.findAllByTestId('card-tile');
    expect(tileNames()).toEqual(['Grocer points', 'Renamed debit']);
  });

  it('shows all 100 cards with no filter applied', async () => {
    await renderWallet(makeCards(100));
    expect(tiles()).toHaveLength(100);
    expect(screen.getByText('100 cards, newest first')).toBeInTheDocument();
  });

  it('shows tile contents: payment digits kept as text, MM/YY expiry, network and type', async () => {
    const card = { ...paymentCard, last4: '0042', expiryMonth: 3, expiryYear: 2029, network: 'mastercard' } as Card;
    await renderWallet([card]);
    const tile = tiles()[0]!;
    expect(tile).toHaveTextContent('0042');
    expect(tile).toHaveTextContent('03/29');
    expect(tile).toHaveTextContent('Mastercard');
    expect(tile).toHaveTextContent('Payment');
    expect(tile).toHaveTextContent('Northwind Bank');
    expect(tile).toHaveTextContent('Everyday debit');
  });

  it('shows no last four, network, expiry or loyalty number on a loyalty tile', async () => {
    await renderWallet([loyaltyCard]);
    const tile = tiles()[0]!;
    expect(tile).toHaveTextContent('Grocer points');
    expect(tile).toHaveTextContent('Fresh Fields Market');
    expect(tile).toHaveTextContent('Loyalty');
    expect(tile).not.toHaveTextContent(/Last four|Expir|Visa|Mastercard|\d\d\/\d\d/);
    expect(tile).not.toHaveTextContent('FFM-2231-8890');
    expect(tile).not.toHaveTextContent('2231');
  });

  it('displays an unknown colour key as the first preset', async () => {
    await renderWallet([{ ...loyaltyCard, colour: '#10B981' }]);
    expect(tiles()[0]).toHaveClass('bg-card-forest');
  });

  it('lays the grid out as 1, 2 (≥640px) and 3 (≥1024px) columns', async () => {
    await renderWallet([paymentCard]);
    expect(screen.getByTestId('card-grid')).toHaveClass('grid-cols-1', 'sm:grid-cols-2', 'lg:grid-cols-3');
  });

  it('renders HTML-looking text literally on the tile', async () => {
    await renderWallet([{ ...loyaltyCard, nickname: '<img src=x onerror=alert(1)>' }]);
    expect(tiles()[0]).toHaveTextContent('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img')).toBeNull();
  });

  it('has no axe violations', async () => {
    await renderWallet([paymentCard, loyaltyCard]);
    expect(await axeViolations()).toEqual([]);
  });
});

describe('navigation', () => {
  it('Add card opens /cards/new', async () => {
    const user = userEvent.setup();
    const { router } = await renderWallet([paymentCard]);
    await user.click(screen.getByRole('link', { name: 'Add card' }));
    expect(router.state.location.pathname).toBe('/cards/new');
  });

  it('clicking a card opens its details, and back returns to the wallet', async () => {
    const user = userEvent.setup();
    const { router } = await renderWallet([paymentCard, loyaltyCard]);
    await user.click(screen.getByRole('link', { name: /Everyday debit/ }));
    expect(router.state.location.pathname).toBe(paths.card(paymentCard.id));
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findAllByTestId('card-tile')).toHaveLength(2);
  });

  it('focusing a card and pressing Enter opens its details', async () => {
    const user = userEvent.setup();
    const { router } = await renderWallet([paymentCard, loyaltyCard]);
    const link = screen.getByRole('link', { name: /Grocer points/ });
    link.focus();
    await user.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe(paths.card(loyaltyCard.id));
  });
});

describe('search and filter', () => {
  const hdfc = { ...paymentCard, id: '11111111-1111-4111-8111-111111111111', issuer: 'HDFC Bank', nickname: 'Travel card', createdAt: '2026-12-10T00:00:00.000Z' } as Card;
  const cards = [paymentCard, loyaltyCard, hdfc];

  it('defaults to All and filters by issuer ignoring case, staying on /', async () => {
    const user = userEvent.setup();
    const { router } = await renderWallet(cards);
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'hdfc');
    await waitFor(() => expect(tileNames()).toEqual(['Travel card']));
    expect(router.state.location.pathname).toBe('/');
  });

  it('matches part of a nickname', async () => {
    const user = userEvent.setup();
    await renderWallet(cards);
    await user.type(screen.getByRole('searchbox'), 'ROCER');
    await waitFor(() => expect(tileNames()).toEqual(['Grocer points']));
  });

  it('does not match a note or loyalty number', async () => {
    const user = userEvent.setup();
    await renderWallet(cards);
    await user.type(screen.getByRole('searchbox'), 'self-checkout');
    expect(await screen.findByRole('heading', { name: 'No cards match' })).toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), '2231');
    expect(await screen.findByRole('heading', { name: 'No cards match' })).toBeInTheDocument();
    expect(tiles()).toHaveLength(0);
  });

  it('clearing the search box restores the full list', async () => {
    const user = userEvent.setup();
    await renderWallet(cards);
    await user.type(screen.getByRole('searchbox'), 'hdfc');
    await waitFor(() => expect(tiles()).toHaveLength(1));
    await user.clear(screen.getByRole('searchbox'));
    await waitFor(() => expect(tiles()).toHaveLength(3));
  });

  it('Payment with empty search shows only payment cards', async () => {
    const user = userEvent.setup();
    await renderWallet(cards);
    await user.click(screen.getByRole('radio', { name: 'Payment' }));
    await waitFor(() => expect(tileNames()).toEqual(['Travel card', 'Everyday debit']));
  });

  it('search with the Loyalty filter returns only matching loyalty cards', async () => {
    const user = userEvent.setup();
    const extra = { ...loyaltyCard, id: '22222222-2222-4222-8222-222222222222', nickname: 'Fresh coffee', issuer: 'Bean There' } as Card;
    const payFresh = { ...paymentCard, id: '33333333-3333-4333-8333-333333333333', nickname: 'Fresh debit' } as Card;
    await renderWallet([...cards, extra, payFresh]);
    await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
    await user.type(screen.getByRole('searchbox'), 'fresh');
    await waitFor(() => expect(tileNames().sort()).toEqual(['Fresh coffee', 'Grocer points']));
  });

  it('shows No cards match (not No cards yet) for Loyalty when only payment cards exist; Clear filters resets both', async () => {
    const user = userEvent.setup();
    await renderWallet([paymentCard]);
    await user.type(screen.getByRole('searchbox'), 'zzz');
    await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
    expect(await screen.findByRole('heading', { name: 'No cards match' })).toBeInTheDocument();
    expect(screen.queryByText('No cards yet')).toBeNull();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
    await waitFor(() => expect(tiles()).toHaveLength(1));
  });

  it('with 100 cards, keeps every rapidly typed character and updates the list within 100 ms', async () => {
    await renderWallet(makeCards(100));
    const box = screen.getByRole('searchbox');
    const text = 'abcdefghijklmnopqrstuvwxyz0123';
    for (let i = 1; i <= text.length; i += 1) fireEvent.change(box, { target: { value: text.slice(0, i) } });
    expect(box).toHaveValue(text);

    fireEvent.change(box, { target: { value: '' } });
    await waitFor(() => expect(tiles()).toHaveLength(100));
    const start = performance.now();
    act(() => {
      fireEvent.change(box, { target: { value: 'Card 9' } });
    });
    await waitFor(() => expect(tiles()).toHaveLength(11), { interval: 1 });
    expect(performance.now() - start).toBeLessThan(100);
  });
});

describe('expiry labels', () => {
  const dec26 = { ...paymentCard, expiryMonth: 12, expiryYear: 2026 } as Card;
  const at = (date: Date) => vi.useFakeTimers({ toFake: ['Date'], now: date });

  it.each([
    [new Date(2026, 10, 30, 10), null],
    [new Date(2026, 11, 31, 10), 'Expires soon'],
    [new Date(2027, 0, 1, 0, 5), 'Expired'],
  ])('a 12/26 card on local %s shows %s', async (date, label) => {
    at(date);
    await renderWallet([dec26]);
    const tile = tiles()[0]!;
    if (label === null) expect(tile).not.toHaveTextContent(/Expires soon|Expired/);
    else expect(tile).toHaveTextContent(label);
    if (label === 'Expires soon') expect(tile).not.toHaveTextContent('Expired');
  });

  it('a card saved with a past expiry shows Expired right away', async () => {
    const repository = createMemoryRepository();
    expect((await repository.createCard(paymentInput({ expiryMonth: 1, expiryYear: 2020 }))).status).toBe(201);
    renderApp('/', repository);
    const [tile] = await screen.findAllByTestId('card-tile');
    expect(tile).toHaveTextContent('Expired');
  });

  it('loyalty cards never get a label', async () => {
    at(new Date(2099, 0, 1));
    await renderWallet([loyaltyCard]);
    expect(tiles()[0]).not.toHaveTextContent(/Expire/);
  });
});

describe('empty wallet', () => {
  const notice = /stay in this browser on this device\. If you clear this site.s data, they are lost/;

  it('shows No cards yet, the browser-storage notice and an Add card button', async () => {
    const user = userEvent.setup();
    const { router } = await renderWallet([]);
    expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(await axeViolations()).toEqual([]);
    const add = screen.getAllByRole('link', { name: 'Add card' });
    expect(add).toHaveLength(1);
    await user.click(add[0]!);
    expect(router.state.location.pathname).toBe('/cards/new');
  });

  it('does not show the notice when there are cards', async () => {
    await renderWallet([paymentCard]);
    expect(screen.queryByText(notice)).toBeNull();
    expect(screen.queryByText('No cards yet')).toBeNull();
  });

  it('shows No cards yet after the last card is deleted', async () => {
    const repository = createMemoryRepository({ cards: [paymentCard] });
    renderApp('/', repository);
    await screen.findAllByTestId('card-tile');
    expect((await repository.deleteCard(paymentCard.id)).status).toBe(204);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    expect(await screen.findByRole('heading', { name: 'No cards yet' })).toBeInTheDocument();
  });
});

describe('storage event', () => {
  it('reloads the list when another tab changes the wallet, keeping the search', async () => {
    const user = userEvent.setup();
    const repository = createMemoryRepository({ cards: [paymentCard] });
    renderApp('/', repository);
    await screen.findAllByTestId('card-tile');
    await user.type(screen.getByRole('searchbox'), 'grocer');
    await screen.findByRole('heading', { name: 'No cards match' });
    const { id, createdAt, updatedAt, ...input } = loyaltyCard;
    void id; void createdAt; void updatedAt;
    await repository.createCard(input);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'some-other-key' }));
    });
    expect(screen.queryAllByTestId('card-tile')).toHaveLength(0);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    await waitFor(() => expect(tileNames()).toEqual(['Grocer points']));
    expect(screen.getByRole('searchbox')).toHaveValue('grocer');
  });
});

describe('unreadable wallet', () => {
  it('shows Couldn’t load your cards and a confirmed reset leads to the empty state', async () => {
    const user = userEvent.setup();
    renderApp('/', { unreadable: true });
    await user.click(await screen.findByRole('button', { name: 'Reset wallet' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Reset your wallet?' });
    await user.click(within(dialog).getByRole('button', { name: 'Reset wallet' }));
    expect(await screen.findByRole('heading', { name: 'No cards yet' })).toBeInTheDocument();
  });

  it('keeps the dialog open with an error when the reset write fails', async () => {
    const user = userEvent.setup();
    renderApp('/', { unreadable: true, failWrites: true });
    await user.click(await screen.findByRole('button', { name: 'Reset wallet' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Reset wallet' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Couldn’t reset the wallet');
    expect(screen.getByRole('heading', { name: 'Couldn’t load your cards' })).toBeInTheDocument();
  });
});
