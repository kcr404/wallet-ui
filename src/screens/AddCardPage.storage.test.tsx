/**
 * Add card against the real localStorage adapter with storage access blocked,
 * so the save-failure state is exercised end to end.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { STORAGE_KEY } from '../domain/card';
import { createLocalStorageRepository } from '../repository/localStorageRepository';
import { renderApp } from '../test/renderApp';

const securityError = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError');
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Add card when storage is blocked', () => {
  it.each([
    ['setItem', ['setItem']],
    ['setItem and getItem', ['setItem', 'getItem']],
  ] as const)('a SecurityError on %s keeps the user on the form with every value', async (_label, methods) => {
    for (const method of methods) vi.spyOn(Storage.prototype, method).mockImplementation(securityError);
    const user = userEvent.setup();
    const { router } = renderApp('/cards/new', createLocalStorageRepository());
    await screen.findByRole('heading', { level: 1, name: 'Add a card' });

    await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
    await user.type(screen.getByLabelText('Nickname'), 'Coffee stamps');
    await user.type(screen.getByLabelText('Bank or store'), 'Bean & Leaf');
    await user.type(screen.getByLabelText('Loyalty number'), 'BL-0099-12');
    await user.click(screen.getByRole('radio', { name: 'Claret' }));
    await user.type(screen.getByLabelText('Note (optional)'), 'Tenth cup free');
    await user.click(screen.getByRole('button', { name: 'Save card' }));

    expect(await screen.findByText(/Couldn.t save this card/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/cards/new');
    expect(screen.getByRole('status')).not.toHaveTextContent('Card saved');
    expect(screen.getByLabelText('Nickname')).toHaveValue('Coffee stamps');
    expect(screen.getByLabelText('Bank or store')).toHaveValue('Bean & Leaf');
    expect(screen.getByLabelText('Loyalty number')).toHaveValue('BL-0099-12');
    expect(screen.getByRole('radio', { name: 'Loyalty' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Claret' })).toBeChecked();
    expect(screen.getByLabelText('Note (optional)')).toHaveValue('Tenth cup free');

    vi.restoreAllMocks();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
