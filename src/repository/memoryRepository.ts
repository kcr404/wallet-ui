import type { Card, WalletStore } from '../domain/card';
import type { CardRepository } from './types';
import * as core from './walletCore';

export interface MemoryRepositoryOptions {
  cards?: Card[];
  /** Simulate an unreadable stored wallet (every call returns 409). */
  unreadable?: boolean;
  /** Simulate a full or blocked store (every write returns 507). */
  failWrites?: boolean;
}

/**
 * In-memory CardRepository with the same contract as the localStorage adapter.
 * Used by tests (injected through RepositoryProvider) and usable as a fallback.
 */
export function createMemoryRepository(options: MemoryRepositoryOptions = {}): CardRepository {
  let store: WalletStore = { version: 1, cards: [...(options.cards ?? [])] };
  let unreadable = options.unreadable ?? false;
  let counter = 0;
  const read = (): core.Loaded =>
    unreadable ? { ok: false } : { ok: true, store: { version: 1, cards: [...store.cards] } };
  const write = (next: WalletStore) => {
    if (options.failWrites) return false;
    store = next;
    return true;
  };
  const newId = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;
  const now = () => new Date().toISOString();

  return {
    listCards: async () => core.list(read()),
    getCard: async (id) => core.get(read(), id),
    findDuplicateCard: async (candidate) => core.findDuplicate(read(), candidate),
    createCard: async (input) => core.create(read(), input, write, newId, now),
    updateCard: async (id, input) => core.update(read(), id, input, write, now),
    deleteCard: async (id) => core.remove(read(), id, write),
    resetWallet: async () => {
      if (!write({ version: 1, cards: [] })) return { status: 507 };
      unreadable = false;
      return { status: 200 };
    },
  };
}
