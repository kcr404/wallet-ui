import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Card, LoyaltyCard, PaymentCard } from '../domain/card';
import { createMemoryRepository } from '../repository/memoryRepository';
import type { CardRepository } from '../repository/types';
import { paths } from '../routes/paths';
import { axeViolations, loyaltyCard as loyaltySample, paymentCard as paymentSample, renderApp } from '../test/renderApp';
import { COPY_DENIED_MESSAGE } from './CardDetailsPage';
import { copyLoyaltyNumber } from './copyLoyaltyNumber';

const payment: PaymentCard = { ...(paymentSample as PaymentCard), note: 'Use for groceries only' };
const loyalty = loyaltySample as LoyaltyCard;

async function stored(repository: CardRepository, id: string): Promise<Card | null> {
  const result = await repository.getCard(id);
  return result.status === 200 ? result.card : null;
}

async function openDetails(card: Card = payment, options: { failWrites?: boolean } = {}) {
  const user = userEvent.setup();
  const result = renderApp(paths.card(card.id), { cards: [card, card === loyalty ? payment : loyalty], ...options });
  await screen.findByRole('heading', { level: 1, name: card.nickname });
  return { user, ...result };
}

const deleteDialog = () => screen.queryByRole('alertdialog', { name: 'Delete this card?' });
const value = (label: string) => {
  const dt = screen.getByText(label, { selector: 'dt' });
  return dt.nextElementSibling as HTMLElement;
};

describe('Card details screen', () => {
  it('shows every saved field of a payment card, including note and name on card', async () => {
    await openDetails();
    expect(document.title).toBe('Card details · Card Wallet');
    expect(value('Type')).toHaveTextContent('Payment');
    expect(value('Bank or store')).toHaveTextContent('Northwind Bank');
    expect(value('Kind')).toHaveTextContent('Debit');
    expect(value('Network')).toHaveTextContent('Visa');
    expect(value('Last 4 digits')).toHaveTextContent('4821');
    expect(value('Expiry')).toHaveTextContent('09/28');
    expect(value('Name on card')).toHaveTextContent('A Shopper');
    expect(value('Note')).toHaveTextContent('Use for groceries only');
    expect(value('Colour')).toHaveTextContent('Forest');
    expect(screen.getByText('Added', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copy/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('omits empty optional fields instead of showing blanks or undefined', async () => {
    const bare: PaymentCard = { ...payment, note: null, nameOnCard: null };
    await openDetails(bare);
    expect(screen.queryByText('Note', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.queryByText('Name on card', { selector: 'dt' })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/undefined|null/);
    for (const dd of document.querySelectorAll('dd')) expect(dd.textContent?.trim()).not.toBe('');
  });

  it('shows a loyalty card’s full number and no payment fields', async () => {
    await openDetails(loyalty);
    expect(screen.getByTestId('loyalty-number')).toHaveTextContent('FFM-2231-8890');
    expect(value('Note')).toHaveTextContent('Scan at self-checkout');
    expect(screen.queryByText('Last 4 digits', { selector: 'dt' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('Edit opens /cards/:id/edit for the same card', async () => {
    const { user, router } = await openDetails();
    await user.click(screen.getByRole('link', { name: 'Edit' }));
    expect(router.state.location.pathname).toBe(paths.editCard(payment.id));
    expect(await screen.findByRole('heading', { level: 1, name: `Edit ${payment.nickname}` })).toBeInTheDocument();
  });

  it('the back link returns to the Wallet', async () => {
    const { user, router } = await openDetails();
    await user.click(screen.getByRole('link', { name: 'Your cards' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('shows Not found with a home link for an unknown id', async () => {
    renderApp('/cards/does-not-exist', { cards: [payment] });
    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to your wallet' })).toHaveAttribute('href', '/');
    expect(screen.queryByText('Bank or store')).not.toBeInTheDocument();
  });
});

describe('copy loyalty number', () => {
  it('places the exact number on the clipboard and announces Copied', async () => {
    const { user } = await openDetails(loyalty);
    await user.click(screen.getByRole('button', { name: 'Copy number' }));
    const status = screen.getByRole('status');
    await waitFor(() => expect(status).toHaveTextContent('Copied'));
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(await navigator.clipboard.readText()).toBe('FFM-2231-8890');
  });

  it('shows an error instead of Copied when the clipboard write is denied', async () => {
    const { user } = await openDetails(loyalty);
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    await user.click(screen.getByRole('button', { name: 'Copy number' }));
    const status = screen.getByRole('status');
    await waitFor(() => expect(status).toHaveTextContent(COPY_DENIED_MESSAGE));
    expect(status).not.toHaveTextContent(/^Copied$/);
    vi.restoreAllMocks();
  });

  it('copyLoyaltyNumber follows the contract statuses', async () => {
    const repository = createMemoryRepository({ cards: [payment, loyalty] });
    const writes: string[] = [];
    const ok = { writeText: async (t: string) => void writes.push(t) };
    const denied = { writeText: () => Promise.reject(new Error('denied')) };
    expect(await copyLoyaltyNumber(repository, loyalty.id, ok)).toEqual({ status: 200 });
    expect(writes).toEqual(['FFM-2231-8890']);
    expect(await copyLoyaltyNumber(repository, loyalty.id, denied)).toEqual({ status: 403 });
    expect(await copyLoyaltyNumber(repository, loyalty.id, null)).toEqual({ status: 403 });
    expect(await copyLoyaltyNumber(repository, 'does-not-exist', ok)).toEqual({ status: 404 });
    expect(await copyLoyaltyNumber(repository, payment.id, ok)).toEqual({ status: 409 });
    expect(writes).toHaveLength(1);
  });
});

describe('delete dialog', () => {
  it('opens over Card details without changing route and names the card', async () => {
    const { user, router } = await openDetails();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = deleteDialog()!;
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(payment.nickname);
    expect(router.state.location.pathname).toBe(paths.card(payment.id));
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('Cancel keeps the card and returns focus to Delete', async () => {
    const { user, repository } = await openDetails();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(deleteDialog()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
    expect(await stored(repository, payment.id)).not.toBeNull();
  });

  it('Escape closes it without deleting and returns focus to Delete', async () => {
    const { user, repository } = await openDetails();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.keyboard('{Escape}');
    expect(deleteDialog()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
    expect(await stored(repository, payment.id)).not.toBeNull();
  });

  it('Tab on the last control wraps to the first, and Shift+Tab wraps back', async () => {
    const { user } = await openDetails();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const confirm = screen.getByRole('button', { name: 'Delete card' });
    await user.tab();
    expect(confirm).toHaveFocus();
    await user.tab();
    expect(cancel).toHaveFocus();
    await user.tab({ shift: true });
    expect(confirm).toHaveFocus();
  });

  it('confirming deletes the card, opens the Wallet and shows Card deleted', async () => {
    const { user, router, repository } = await openDetails();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete card' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.getByRole('status')).toHaveTextContent('Card deleted');
    expect(await stored(repository, payment.id)).toBeNull();
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: new RegExp(payment.nickname) })).not.toBeInTheDocument();

    await act(() => router.navigate(paths.card(payment.id)));
    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  it('a failed write keeps the card, stays on details and shows an error', async () => {
    const { user, router, repository } = await openDetails(payment, { failWrites: true });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete card' }));
    const dialog = deleteDialog()!;
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/Couldn.t delete this card/);
    expect(router.state.location.pathname).toBe(paths.card(payment.id));
    expect(screen.getByRole('status')).not.toHaveTextContent('Card deleted');
    expect(await stored(repository, payment.id)).not.toBeNull();
  });

  it('can be completed using only the keyboard', async () => {
    const { user, router, repository } = await openDetails();
    const del = screen.getByRole('button', { name: 'Delete' });
    // Tab through the page until Delete has focus.
    for (let i = 0; i < 10 && document.activeElement !== del; i += 1) await user.tab();
    expect(del).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(deleteDialog()).toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Delete card' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await stored(repository, payment.id)).toBeNull();
  });
});
