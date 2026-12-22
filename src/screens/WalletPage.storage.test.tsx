/**
 * Wallet unreadable-data recovery against the real localStorage adapter, so
 * the tests can check exactly what is (and is not) stored.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { STORAGE_KEY } from '../domain/card';
import { createLocalStorageRepository } from '../repository/localStorageRepository';
import { axeViolations, renderApp } from '../test/renderApp';

afterEach(() => localStorage.clear());

describe('unreadable wallet (localStorage)', () => {
  it('shows Couldn’t load your cards for invalid JSON and leaves the stored value unchanged', async () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    renderApp('/', createLocalStorageRepository());
    expect(await screen.findByRole('heading', { name: 'Couldn’t load your cards' })).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{not json');
    expect(await axeViolations()).toEqual([]);
  });

  it('asks for confirmation; Cancel erases nothing and returns focus', async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, '{"version":2,"cards":[]}');
    renderApp('/', createLocalStorageRepository());
    await user.click(await screen.findByRole('button', { name: 'Reset wallet' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Reset your wallet?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"version":2,"cards":[]}');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"version":2,"cards":[]}');
    expect(screen.getByRole('button', { name: 'Reset wallet' })).toHaveFocus();
  });

  it('confirming leaves an empty version-1 wallet and shows the empty state', async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, '{not json');
    renderApp('/', createLocalStorageRepository());
    await user.click(await screen.findByRole('button', { name: 'Reset wallet' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Reset wallet' }));
    expect(await screen.findByRole('heading', { name: 'No cards yet' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({ version: 1, cards: [] });
    expect(screen.getByText('Wallet reset')).toBeInTheDocument();
  });
});
