import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TOAST_DURATION_MS } from '../components/Toast';
import type { Card, LoyaltyCard, PaymentCard } from '../domain/card';
import { createMemoryRepository, type MemoryRepositoryOptions } from '../repository/memoryRepository';
import type { CardRepository } from '../repository/types';
import { axeViolations, loyaltyCard as loyaltySample, paymentCard as paymentSample, renderApp } from '../test/renderApp';

const paymentCard = paymentSample as PaymentCard;
const loyaltyCard = loyaltySample as LoyaltyCard;

type User = ReturnType<typeof userEvent.setup>;

const field = (name: RegExp | string) => screen.getByLabelText(name) as HTMLInputElement;
const saveButton = () => screen.getByRole('button', { name: 'Save card' });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;

async function openAdd(repo: CardRepository | MemoryRepositoryOptions = {}, user: User = userEvent.setup()) {
  const result = renderApp('/cards/new', repo);
  await screen.findByRole('heading', { level: 1, name: 'Add a card' });
  return { user, ...result };
}

async function fillPayment(user: User, o: Record<string, string> = {}) {
  await user.type(field('Nickname'), o.nickname ?? 'Travel card');
  await user.type(field('Bank or store'), o.issuer ?? 'Northwind Bank');
  await user.click(screen.getByRole('radio', { name: 'Credit' }));
  await user.click(screen.getByRole('radio', { name: 'Mastercard' }));
  await user.type(field('Last 4 digits'), o.last4 ?? '7730');
  await user.type(field(/Expiry/), o.expiry ?? '03/29');
}

async function fillLoyalty(user: User, o: Record<string, string> = {}) {
  await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
  await user.type(field('Nickname'), o.nickname ?? 'Points again');
  await user.type(field('Bank or store'), o.issuer ?? 'Fresh Fields Market');
  await user.type(field('Loyalty number'), o.loyaltyNumber ?? 'FFM 2231 8890');
}

async function stored(repository: CardRepository): Promise<Card[]> {
  const result = await repository.listCards();
  return result.status === 200 ? result.cards : [];
}

const duplicateDialog = () => screen.queryByRole('dialog', { name: 'You may already have this card' });

describe('Add card screen', () => {
  it('opens at /cards/new with every text field empty, a type choice and a preview', async () => {
    await openAdd();
    expect(document.title).toBe('Add a card · Card Wallet');
    expect(screen.getByRole('group', { name: 'Card type' })).toBeInTheDocument();
    expect(screen.getByTestId('card-preview')).toBeInTheDocument();
    const textInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="text"], textarea'));
    expect(textInputs.length).toBeGreaterThan(0);
    for (const input of textInputs) expect(input.value).toBe('');
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Loyalty' }));
    expect(field('Loyalty number').value).toBe('');
    expect(await axeViolations()).toEqual([]);
  });

  it('Cancel with no changes returns to the Wallet without saving', async () => {
    const { user, repository, router } = await openAdd({ cards: [paymentCard] });
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(await stored(repository)).toEqual([paymentCard]);
  });

  it('a valid save stores the card with a UUID, ISO timestamps and the first colour, then lists it first', async () => {
    const { user, repository, router } = await openAdd({ cards: [loyaltyCard, paymentCard] });
    await fillPayment(user);
    await user.click(saveButton());

    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('status')).toHaveTextContent('Card saved');

    const cards = await stored(repository);
    expect(cards).toHaveLength(3);
    const saved = cards[0]!;
    expect(saved).toMatchObject({ type: 'payment', nickname: 'Travel card', last4: '7730', colour: 'forest' });
    expect(saved.id).toMatch(UUID_RE);
    expect(saved.createdAt).toMatch(ISO_RE);
    expect(saved.updatedAt).toMatch(ISO_RE);
    expect(new Date(saved.createdAt).toISOString()).toBe(saved.createdAt);
    expect(saved.updatedAt).toBe(saved.createdAt);

    const tiles = await screen.findAllByTestId('card-tile');
    expect(tiles).toHaveLength(3);
    expect(tiles[0]).toHaveTextContent('Travel card');
    expect(tiles[0]).toHaveAttribute('href', `/cards/${saved.id}`);
  });

  it('the Card saved message disappears on its own within 5 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      await openAdd({}, user);
      await fillPayment(user);
      await user.click(saveButton());
      await screen.findByRole('heading', { level: 1, name: 'Your cards' });
      const region = screen.getByRole('status');
      expect(region).toHaveTextContent('Card saved');
      expect(TOAST_DURATION_MS).toBeLessThanOrEqual(5000);
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(region).not.toHaveTextContent('Card saved');
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['123', '12345'])('last four "%s" blocks the save and shows the field error', async (digits) => {
    const { user, repository, router } = await openAdd();
    await fillPayment(user, { last4: digits });
    await user.click(saveButton());
    const last4 = field('Last 4 digits');
    expect(last4).toHaveAttribute('aria-invalid', 'true');
    expect(document.getElementById('card-last4-error')).toHaveTextContent('Enter only the last 4 digits');
    expect(last4).toHaveFocus();
    expect(last4.value).toBe(digits);
    expect(router.state.location.pathname).toBe('/cards/new');
    expect(await stored(repository)).toEqual([]);
  });

  it('pressing Save twice quickly creates only one card', async () => {
    const repository = createMemoryRepository();
    const createCard = vi.fn(repository.createCard);
    const { user } = await openAdd({ ...repository, createCard });
    await fillPayment(user);
    const form = saveButton().closest('form')!;
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await screen.findByRole('heading', { level: 1, name: 'Your cards' });
    expect(createCard).toHaveBeenCalledTimes(1);
    expect(await stored(repository)).toHaveLength(1);
  });
});

describe('duplicate warning', () => {
  it('warns before storing a payment card with the same issuer and last four', async () => {
    const repository = createMemoryRepository({ cards: [paymentCard] });
    const createCard = vi.fn(repository.createCard);
    const { user } = await openAdd({ ...repository, createCard });
    await fillPayment(user, { issuer: paymentCard.issuer, last4: paymentCard.last4 });
    await user.click(saveButton());

    const dialog = await screen.findByRole('dialog', { name: 'You may already have this card' });
    expect(dialog).toHaveTextContent(paymentCard.issuer);
    expect(dialog).toHaveTextContent(paymentCard.last4);
    expect(dialog).toHaveTextContent(paymentCard.nickname);
    expect(createCard).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('button', { name: 'Go back' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('Save anyway stores the second card and shows Card saved', async () => {
    const { user, repository } = await openAdd({ cards: [paymentCard] });
    await fillPayment(user, { issuer: paymentCard.issuer, last4: paymentCard.last4 });
    await user.click(saveButton());
    await user.click(await screen.findByRole('button', { name: 'Save anyway' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Card saved');
    const cards = await stored(repository);
    expect(cards).toHaveLength(2);
    expect(cards.filter((c) => c.type === 'payment' && c.last4 === paymentCard.last4)).toHaveLength(2);
    expect(cards.filter((c) => c.issuer === paymentCard.issuer)).toHaveLength(2);
  });

  it.each([
    ['Go back', (user: User) => user.click(screen.getByRole('button', { name: 'Go back' }))],
    ['Escape', (user: User) => user.keyboard('{Escape}')],
  ])('%s closes the warning, keeps the form and stores nothing', async (_name, dismiss) => {
    const { user, repository, router } = await openAdd({ cards: [paymentCard] });
    await fillPayment(user, { issuer: paymentCard.issuer, last4: paymentCard.last4 });
    await user.click(saveButton());
    await screen.findByRole('dialog');
    await dismiss(user);

    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(duplicateDialog()).toBeNull();
    expect(saveButton()).toHaveFocus();
    expect(router.state.location.pathname).toBe('/cards/new');
    expect(field('Nickname').value).toBe('Travel card');
    expect(await stored(repository)).toEqual([paymentCard]);
    expect(screen.getByRole('status')).not.toHaveTextContent('Card saved');
  });

  it('compares issuers ignoring case and surrounding whitespace', async () => {
    const { user } = await openAdd({ cards: [paymentCard] });
    await fillPayment(user, { issuer: `  ${paymentCard.issuer.toUpperCase()}  `, last4: paymentCard.last4 });
    await user.click(saveButton());
    expect(await screen.findByRole('dialog', { name: 'You may already have this card' })).toBeInTheDocument();
  });

  it('shows no warning for the same issuer and digits on a different card type', async () => {
    // A loyalty card whose number equals the payment card's last four digits.
    const loyaltySame: Card = { ...loyaltyCard, issuer: paymentCard.issuer, loyaltyNumber: paymentCard.last4 };
    const { user, repository } = await openAdd({ cards: [loyaltySame] });
    await fillPayment(user, { issuer: paymentCard.issuer, last4: paymentCard.last4 });
    await user.click(saveButton());
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(duplicateDialog()).toBeNull();
    expect(await stored(repository)).toHaveLength(2);
  });

  it('warns for a loyalty card whose number differs only in spaces, hyphens and case', async () => {
    const { user } = await openAdd({ cards: [loyaltyCard] });
    await fillLoyalty(user, { issuer: 'fresh fields market', loyaltyNumber: 'ffm22318890' });
    await user.click(saveButton());
    const dialog = await screen.findByRole('dialog', { name: 'You may already have this card' });
    expect(dialog).toHaveTextContent(loyaltyCard.loyaltyNumber);
  });

  it('shows no warning for a different last four', async () => {
    const { user, repository } = await openAdd({ cards: [paymentCard] });
    await fillPayment(user, { issuer: paymentCard.issuer, last4: '0001' });
    await user.click(saveButton());
    await screen.findByRole('heading', { level: 1, name: 'Your cards' });
    expect(await stored(repository)).toHaveLength(2);
  });
});

describe('save failure', () => {
  it('a 507 keeps the user on the form with every value and no Card saved message', async () => {
    const { user, repository, router } = await openAdd({ failWrites: true });
    await fillPayment(user);
    await user.type(field('Name on card (optional)'), 'A Traveller');
    await user.click(screen.getByRole('radio', { name: 'Navy' }));
    await user.type(field('Note (optional)'), 'Use abroad');
    await user.click(saveButton());

    expect(await screen.findByText(/Couldn.t save this card/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/cards/new');
    expect(screen.getByRole('status')).not.toHaveTextContent('Card saved');
    expect(field('Nickname').value).toBe('Travel card');
    expect(field('Bank or store').value).toBe('Northwind Bank');
    expect(screen.getByRole('radio', { name: 'Credit' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Mastercard' })).toBeChecked();
    expect(field('Last 4 digits').value).toBe('7730');
    expect(field(/Expiry/).value).toBe('03/29');
    expect(field('Name on card (optional)').value).toBe('A Traveller');
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
    expect(field('Note (optional)').value).toBe('Use abroad');
    expect(saveButton()).toBeEnabled();
    expect(saveButton()).toHaveFocus();
    expect(await stored(repository)).toEqual([]);
    expect(await axeViolations()).toEqual([]);
  });

  it('retrying after a failure clears the notice once the save succeeds', async () => {
    const repository = createMemoryRepository();
    let fail = true;
    const createCard: CardRepository['createCard'] = async (input) =>
      fail ? { status: 507 } : repository.createCard(input);
    const { user } = await openAdd({ ...repository, createCard });
    await fillPayment(user);
    await user.click(saveButton());
    await screen.findByText(/Couldn.t save this card/);
    fail = false;
    await user.click(saveButton());
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Card saved');
  });
});

describe('unsaved-changes guard on Add', () => {
  const leaveDialog = () => screen.queryByRole('alertdialog', { name: 'Discard your changes?' });

  it('Cancel after typing asks; declining keeps every value, confirming returns to the Wallet unsaved', async () => {
    const { user, router, repository } = await openAdd();
    await user.type(field('Nickname'), 'Gym pass');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/cards/new');

    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(leaveDialog()).not.toBeInTheDocument();
    expect(field('Nickname').value).toBe('Gym pass');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByText('No cards yet')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(await stored(repository)).toEqual([]);
  });

  it('switching the type counts as a change', async () => {
    const { user } = await openAdd();
    await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
    await user.click(screen.getByRole('link', { name: 'Your cards' }));
    expect(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).toBeInTheDocument();
  });

  it('prompts on tab close only with unsaved changes, and not after Save anyway', async () => {
    const { user } = await openAdd({ cards: [paymentCard] });
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unload()).toBe(false);
    await fillPayment(user, { last4: paymentCard.last4 });
    expect(unload()).toBe(true);
    await user.click(saveButton());
    await user.click(await screen.findByRole('button', { name: 'Save anyway' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(leaveDialog()).not.toBeInTheDocument();
    expect(unload()).toBe(false);
  });
});
