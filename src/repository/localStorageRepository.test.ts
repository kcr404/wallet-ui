import { STORAGE_KEY, type CardInput } from '../domain/card';
import { createLocalStorageRepository } from './localStorageRepository';

const input: CardInput = {
  type: 'loyalty',
  nickname: 'Grocer points',
  issuer: 'Fresh Fields Market',
  colour: 'brass',
  note: null,
  loyaltyNumber: 'FFM-2231-8890',
};

describe('localStorage adapter', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('writes the whole version-1 document under card-wallet', async () => {
    const repo = createLocalStorageRepository();
    const created = await repo.createCard(input);
    expect(created.status).toBe(201);
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
    expect(stored.version).toBe(1);
    expect(stored.cards).toHaveLength(1);
    const listed = await repo.listCards();
    expect(listed.status).toBe(200);
  });

  it('reports an unreadable wallet as 409 and leaves it unchanged', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{"version":2,"cards":[]}');
    const repo = createLocalStorageRepository();
    expect((await repo.listCards()).status).toBe(409);
    expect((await repo.createCard(input)).status).toBe(409);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('{"version":2,"cards":[]}');
  });

  it('turns a blocked read into an empty wallet and a blocked write into 507', async () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    const repo = createLocalStorageRepository();
    expect(await repo.listCards()).toEqual({ status: 200, cards: [] });
    expect((await repo.createCard(input)).status).toBe(507);
  });

  it('returns 404 for an unknown or non-UUID id', async () => {
    const repo = createLocalStorageRepository();
    expect((await repo.getCard('does-not-exist')).status).toBe(404);
  });
});
