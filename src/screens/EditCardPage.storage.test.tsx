/**
 * Edit card against the real localStorage adapter with writes blocked, so the
 * save-failure state is exercised end to end.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { STORAGE_KEY, type PaymentCard } from '../domain/card';
import { createLocalStorageRepository } from '../repository/localStorageRepository';
import { paths } from '../routes/paths';
import { paymentCard as paymentSample, renderApp } from '../test/renderApp';

const paymentCard = paymentSample as PaymentCard;

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Edit card when storage is blocked', () => {
  it('a SecurityError on save keeps the user on the form with every value and the stored card unchanged', async () => {
    const original = JSON.stringify({ version: 1, cards: [paymentCard] });
    localStorage.setItem(STORAGE_KEY, original);
    const user = userEvent.setup();
    const { router } = renderApp(paths.editCard(paymentCard.id), createLocalStorageRepository());
    await screen.findByRole('heading', { level: 1, name: `Edit ${paymentCard.nickname}` });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });
    const nickname = screen.getByLabelText('Nickname');
    await user.clear(nickname);
    await user.type(nickname, 'Holiday');
    await user.clear(screen.getByLabelText(/Expiry/));
    await user.type(screen.getByLabelText(/Expiry/), '11/30');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/Couldn.t save this card/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.editCard(paymentCard.id));
    expect(screen.getByRole('status')).not.toHaveTextContent(/saved/i);
    expect(screen.getByLabelText('Nickname')).toHaveValue('Holiday');
    expect(screen.getByLabelText('Bank or store')).toHaveValue(paymentCard.issuer);
    expect(screen.getByLabelText('Last 4 digits')).toHaveValue(paymentCard.last4);
    expect(screen.getByLabelText(/Expiry/)).toHaveValue('11/30');
    expect(screen.getByLabelText(/Name on card/)).toHaveValue(paymentCard.nameOnCard);
    expect(screen.getByRole('radio', { name: 'Debit' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Visa' })).toBeChecked();

    vi.restoreAllMocks();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(original);
  });
});
