/**
 * Delete against the real localStorage adapter: the card is gone after a
 * "refresh" (a fresh repository reading the same storage), and a blocked write
 * leaves it in place.
 */
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { STORAGE_KEY } from '../domain/card';
import { createLocalStorageRepository } from '../repository/localStorageRepository';
import { paths } from '../routes/paths';
import { loyaltyCard, paymentCard, renderApp } from '../test/renderApp';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Delete card with browser storage', () => {
  it('removes the card permanently, including after a refresh', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, cards: [loyaltyCard, paymentCard] }));
    const user = userEvent.setup();
    const { router } = renderApp(paths.card(paymentCard.id), createLocalStorageRepository());
    await screen.findByRole('heading', { level: 1, name: paymentCard.nickname });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete card' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.version).toBe(1);
    expect(saved.cards.map((c: { id: string }) => c.id)).toEqual([loyaltyCard.id]);

    cleanup();
    renderApp(paths.card(paymentCard.id), createLocalStorageRepository());
    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  it('a blocked write keeps the card and shows an error', async () => {
    const original = JSON.stringify({ version: 1, cards: [paymentCard] });
    localStorage.setItem(STORAGE_KEY, original);
    const user = userEvent.setup();
    const { router } = renderApp(paths.card(paymentCard.id), createLocalStorageRepository());
    await screen.findByRole('heading', { level: 1, name: paymentCard.nickname });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete card' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Couldn.t delete this card/);
    expect(router.state.location.pathname).toBe(paths.card(paymentCard.id));
    vi.restoreAllMocks();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(original);
  });
});
