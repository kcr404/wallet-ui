import { STORAGE_KEY, type WalletStore } from '../domain/card';
import type { CardRepository } from './types';
import * as core from './walletCore';

/**
 * The localStorage adapter: the only file in the app that touches browser
 * storage (enforced by ESLint). Every access is wrapped in try/catch; a
 * blocked read yields an empty wallet, a failed write yields 507.
 */
function read(): core.Loaded {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { ok: true, store: { version: 1, cards: [] } };
  }
  if (raw === null) return { ok: true, store: { version: 1, cards: [] } };
  try {
    const parsed: unknown = JSON.parse(raw);
    return core.isWalletStore(parsed) ? { ok: true, store: parsed } : { ok: false };
  } catch {
    return { ok: false };
  }
}

function write(store: WalletStore): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

export function createLocalStorageRepository(): CardRepository {
  return {
    listCards: async () => core.list(read()),
    getCard: async (id) => core.get(read(), id),
    findDuplicateCard: async (candidate) => core.findDuplicate(read(), candidate),
    createCard: async (input) => core.create(read(), input, write, newId, now),
    updateCard: async (id, input) => core.update(read(), id, input, write, now),
    deleteCard: async (id) => core.remove(read(), id, write),
    resetWallet: async () => (write({ version: 1, cards: [] }) ? { status: 200 } : { status: 507 }),
  };
}
