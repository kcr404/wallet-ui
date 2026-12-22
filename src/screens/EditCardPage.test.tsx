import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Card, LoyaltyCard, PaymentCard } from '../domain/card';
import type { CardRepository } from '../repository/types';
import { paths } from '../routes/paths';
import { axeViolations, loyaltyCard as loyaltySample, paymentCard as paymentSample, renderApp } from '../test/renderApp';

const travel: PaymentCard = {
  ...(paymentSample as PaymentCard),
  id: '3c9d2f1e-7a4b-4e8c-9d2a-1b5c7e9f0a2d',
  nickname: 'Travel',
  issuer: 'Harbour Credit Union',
  kind: 'credit',
  network: 'mastercard',
  last4: '0042',
  expiryMonth: 3,
  expiryYear: 2029,
  nameOnCard: 'J Rivera',
  colour: 'navy',
  note: 'No foreign fees',
  createdAt: '2026-10-01T08:00:00.000Z',
  updatedAt: '2026-10-01T08:00:00.000Z',
};
const loyalty = loyaltySample as LoyaltyCard;

const field = (name: RegExp | string) => screen.getByLabelText(name) as HTMLInputElement;
const leaveDialog = () => screen.queryByRole('alertdialog', { name: 'Discard your changes?' });

async function stored(repository: CardRepository, id: string): Promise<Card | null> {
  const result = await repository.getCard(id);
  return result.status === 200 ? result.card : null;
}

async function openEdit(card: Card = travel, failWrites = false) {
  const user = userEvent.setup();
  const result = renderApp(paths.editCard(card.id), { cards: [card, loyalty], failWrites });
  await screen.findByRole('heading', { level: 1, name: `Edit ${card.nickname}` });
  return { user, ...result };
}

/** Starts on Card details and opens Edit, so the history has somewhere to go back to. */
async function openEditFromDetails(card: Card = travel) {
  const user = userEvent.setup();
  const result = renderApp(paths.card(card.id), { cards: [card] });
  await user.click(await screen.findByRole('link', { name: 'Edit' }));
  await screen.findByRole('heading', { level: 1, name: `Edit ${card.nickname}` });
  return { user, ...result };
}

describe('Edit card screen', () => {
  it('pre-fills every stored value of a payment card', async () => {
    await openEdit();
    expect(document.title).toBe('Edit card · Card Wallet');
    expect(field('Nickname')).toHaveValue('Travel');
    expect(field('Bank or store')).toHaveValue('Harbour Credit Union');
    expect(screen.getByRole('radio', { name: 'Credit' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Mastercard' })).toBeChecked();
    expect(field('Last 4 digits')).toHaveValue('0042');
    expect(field(/Expiry/)).toHaveValue('03/29');
    expect(field(/Name on card/)).toHaveValue('J Rivera');
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
    expect(field(/Note/)).toHaveValue('No foreign fees');
    expect(await axeViolations()).toEqual([]);
  });

  it('pre-fills a loyalty card, with its number', async () => {
    await openEdit(loyalty);
    expect(field('Nickname')).toHaveValue(loyalty.nickname);
    expect(field('Bank or store')).toHaveValue(loyalty.issuer);
    expect(field('Loyalty number')).toHaveValue(loyalty.loyaltyNumber);
    expect(screen.getByRole('radio', { name: 'Brass' })).toBeChecked();
    expect(field(/Note/)).toHaveValue(loyalty.note);
  });

  it('does not offer the card type choice', async () => {
    await openEdit();
    expect(screen.queryByRole('group', { name: 'Card type' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Loyalty' })).not.toBeInTheDocument();
    expect(screen.getByText(/Payment card · the type can.t be changed/)).toBeInTheDocument();
  });

  it('shows Not found for an unknown id instead of an empty form', async () => {
    renderApp('/cards/does-not-exist/edit', { cards: [travel] });
    expect(await screen.findByRole('heading', { level: 1, name: /not found/i })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Card details' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Nickname')).not.toBeInTheDocument();
  });

  it('saving a new nickname returns to Card details showing it, keeping type and createdAt', async () => {
    const { user, router, repository } = await openEdit();
    await user.clear(field('Nickname'));
    await user.type(field('Nickname'), 'Holiday');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Holiday' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.card(travel.id));
    expect(screen.getByRole('status')).toHaveTextContent('Changes saved');
    expect(leaveDialog()).not.toBeInTheDocument();

    const saved = (await stored(repository, travel.id)) as PaymentCard;
    expect(saved.nickname).toBe('Holiday');
    expect(saved.type).toBe('payment');
    expect(saved.last4).toBe('0042');
    expect(saved.createdAt).toBe(travel.createdAt);
    expect(saved.updatedAt).not.toBe(travel.updatedAt);
    expect(Date.parse(saved.updatedAt)).toBeGreaterThan(Date.parse(travel.updatedAt));
  });

  it('validates edits like Add and stays on the form', async () => {
    const { user, router, repository } = await openEdit();
    await user.clear(field('Last 4 digits'));
    await user.type(field('Last 4 digits'), '00421');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Enter only the last 4 digits')).toBeInTheDocument();
    expect(field('Last 4 digits')).toHaveFocus();
    expect(router.state.location.pathname).toBe(paths.editCard(travel.id));
    expect(await stored(repository, travel.id)).toEqual(travel);
  });

  it('a failed storage save keeps the user on the form with every value and no success', async () => {
    const { user, router, repository } = await openEdit(travel, true);
    await user.clear(field('Nickname'));
    await user.type(field('Nickname'), 'Holiday');
    await user.click(screen.getByRole('radio', { name: 'Claret' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/Couldn.t save this card/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.editCard(travel.id));
    expect(screen.getByRole('status')).not.toHaveTextContent('Changes saved');
    expect(field('Nickname')).toHaveValue('Holiday');
    expect(field('Last 4 digits')).toHaveValue('0042');
    expect(screen.getByRole('radio', { name: 'Claret' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    expect(await stored(repository, travel.id)).toEqual(travel);
  });
});

describe('Unsaved-changes guard on Edit', () => {
  it('Cancel with no changes returns to Card details without asking', async () => {
    const { user, router } = await openEdit();
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Travel' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.card(travel.id));
    expect(leaveDialog()).not.toBeInTheDocument();
  });

  it('Cancel after typing asks; confirming discards and Card details still shows the stored nickname', async () => {
    const { user, router, repository } = await openEdit();
    await user.clear(field('Nickname'));
    await user.type(field('Nickname'), 'Holiday');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Discard your changes?' });
    expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();
    expect(router.state.location.pathname).toBe(paths.editCard(travel.id));
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Travel' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.card(travel.id));
    expect(dialog).not.toBeInTheDocument();
    expect(await stored(repository, travel.id)).toEqual(travel);
  });

  it('declining keeps the user on the form with every typed value', async () => {
    const { user, router } = await openEdit();
    await user.clear(field('Nickname'));
    await user.type(field('Nickname'), 'Holiday');
    await user.type(field(/Note/), ' abroad');
    await user.click(screen.getByRole('radio', { name: 'Debit' }));
    const cancel = screen.getByRole('link', { name: 'Cancel' });
    await user.click(cancel);
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));

    expect(leaveDialog()).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.editCard(travel.id));
    expect(field('Nickname')).toHaveValue('Holiday');
    expect(field(/Note/)).toHaveValue('No foreign fees abroad');
    expect(screen.getByRole('radio', { name: 'Debit' })).toBeChecked();
    expect(cancel).toHaveFocus();
  });

  it('Escape declines too', async () => {
    const { user, router } = await openEdit();
    await user.type(field('Nickname'), '!');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await screen.findByRole('alertdialog');
    await user.keyboard('{Escape}');
    expect(leaveDialog()).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.editCard(travel.id));
    expect(field('Nickname')).toHaveValue('Travel!');
  });

  it('typing a value back to the stored one leaves without asking', async () => {
    const { user, router } = await openEdit();
    await user.type(field('Nickname'), 'x');
    await user.type(field('Nickname'), '{Backspace}');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.card(travel.id)));
    expect(leaveDialog()).not.toBeInTheDocument();
  });

  it('guards in-app links such as the back link', async () => {
    const { user, router } = await openEdit();
    await user.type(field('Bank or store'), ' Ltd');
    await user.click(screen.getByRole('link', { name: 'Card details' }));
    expect(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.editCard(travel.id));
  });

  it('guards the browser back button', async () => {
    const { user, router } = await openEditFromDetails();
    await user.type(field('Nickname'), ' 2027');
    await act(() => router.navigate(-1));

    expect(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.editCard(travel.id));
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(field('Nickname')).toHaveValue('Travel 2027');

    await act(() => router.navigate(-1));
    await user.click(await screen.findByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Travel' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.card(travel.id));
  });

  it('back with no changes leaves without asking', async () => {
    const { router } = await openEditFromDetails();
    await act(() => router.navigate(-1));
    expect(await screen.findByRole('heading', { level: 1, name: 'Travel' })).toBeInTheDocument();
    expect(leaveDialog()).not.toBeInTheDocument();
  });

  it('asks the browser to prompt on close or reload only while there are unsaved changes', async () => {
    const { user } = await openEdit();
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unload()).toBe(false);
    await user.type(field('Nickname'), 's');
    expect(unload()).toBe(true);
    await user.type(field('Nickname'), '{Backspace}');
    expect(unload()).toBe(false);
  });

  it('stops prompting once the edit is saved', async () => {
    const { user } = await openEdit();
    await user.type(field('Nickname'), 's');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByRole('heading', { level: 1, name: 'Travels' });
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
