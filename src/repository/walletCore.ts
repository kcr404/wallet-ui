import type { Card, CardInput, WalletStore } from '../domain/card';
import type {
  CreateCardResult,
  DeleteCardResult,
  FindDuplicateResult,
  GetCardResult,
  ListCardsResult,
  UpdateCardResult,
} from './types';

/**
 * Storage-agnostic wallet operations shared by the localStorage adapter and
 * the in-memory adapter. Each write receives a fresh read of the document.
 *
 * NOTE: minimal stub. The schema guard and validators belong to card-rules and
 * the full repository behaviour to the card repository work; replace
 * `isWalletStore` and add validation when those land.
 */
export function isWalletStore(value: unknown): value is WalletStore {
  if (typeof value !== 'object' || value === null) return false;
  const doc = value as { version?: unknown; cards?: unknown };
  if (doc.version !== 1 || !Array.isArray(doc.cards)) return false;
  return doc.cards.every(
    (c: unknown) =>
      typeof c === 'object' &&
      c !== null &&
      typeof (c as Card).id === 'string' &&
      ((c as Card).type === 'payment' || (c as Card).type === 'loyalty'),
  );
}

export function sortNewestFirst(cards: Card[]): Card[] {
  return [...cards].sort((a, b) =>
    a.createdAt === b.createdAt ? a.id.localeCompare(b.id) : a.createdAt < b.createdAt ? 1 : -1,
  );
}

const norm = (s: string) => s.trim().toLowerCase();
const normDigits = (s: string) => s.replace(/[\s-]/g, '').toLowerCase();

export type Loaded = { ok: true; store: WalletStore } | { ok: false };

export function list(loaded: Loaded): ListCardsResult {
  return loaded.ok ? { status: 200, cards: sortNewestFirst(loaded.store.cards) } : { status: 409 };
}

export function get(loaded: Loaded, id: string): GetCardResult {
  if (!loaded.ok) return { status: 409 };
  const card = loaded.store.cards.find((c) => c.id === id);
  return card ? { status: 200, card } : { status: 404 };
}

export function findDuplicate(loaded: Loaded, candidate: CardInput): FindDuplicateResult {
  if (!loaded.ok) return { status: 409 };
  const match = loaded.store.cards.find((c) => {
    if (c.type !== candidate.type || norm(c.issuer) !== norm(candidate.issuer)) return false;
    if (c.type === 'payment' && candidate.type === 'payment') return c.last4 === candidate.last4;
    if (c.type === 'loyalty' && candidate.type === 'loyalty')
      return normDigits(c.loyaltyNumber) === normDigits(candidate.loyaltyNumber);
    return false;
  });
  return match ? { status: 200, card: match } : { status: 204 };
}

type Write = (store: WalletStore) => boolean;

export function create(
  loaded: Loaded,
  input: CardInput,
  write: Write,
  newId: () => string,
  now: () => string,
): CreateCardResult {
  if (!loaded.ok) return { status: 409 };
  const ts = now();
  const card = { ...input, id: newId(), createdAt: ts, updatedAt: ts } as Card;
  const store: WalletStore = { version: 1, cards: [...loaded.store.cards, card] };
  return write(store) ? { status: 201, card } : { status: 507 };
}

export function update(
  loaded: Loaded,
  id: string,
  input: CardInput,
  write: Write,
  now: () => string,
): UpdateCardResult {
  if (!loaded.ok) return { status: 409 };
  const existing = loaded.store.cards.find((c) => c.id === id);
  if (!existing) return { status: 404 };
  if (existing.type !== input.type) return { status: 400, errors: { type: 'Card type cannot change' } };
  const card = { ...input, id, createdAt: existing.createdAt, updatedAt: now() } as Card;
  const store: WalletStore = {
    version: 1,
    cards: loaded.store.cards.map((c) => (c.id === id ? card : c)),
  };
  return write(store) ? { status: 200, card } : { status: 507 };
}

export function remove(loaded: Loaded, id: string, write: Write): DeleteCardResult {
  if (!loaded.ok) return { status: 409 };
  if (!loaded.store.cards.some((c) => c.id === id)) return { status: 404 };
  const store: WalletStore = { version: 1, cards: loaded.store.cards.filter((c) => c.id !== id) };
  return write(store) ? { status: 204 } : { status: 507 };
}
