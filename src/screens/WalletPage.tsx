import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import { CardTile } from '../components/CardTile';
import { Dialog } from '../components/Dialog';
import { AlertIcon, InfoIcon, PlusIcon, SearchIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { STORAGE_KEY, type Card, type CardType } from '../domain/card';
import { matchesSearch, normaliseQuery, searchKey } from '../domain/cardRules';
import type { ListCardsResult } from '../repository/types';
import { useRepository } from '../repository/RepositoryContext';
import { paths } from '../routes/paths';
import { LoadingState, PageHeading } from './PageHeading';

type TypeFilter = 'all' | CardType;
type WalletState = { status: 'loading' } | ListCardsResult;

/**
 * Wallet (home) screen: lists every card newest first (the repository sorts),
 * with live search and a type filter applied in memory, plus the empty,
 * no-results and unreadable-data states. Reloads when another tab changes
 * the stored wallet.
 */
export function WalletPage() {
  const repository = useRepository();
  const [state, setState] = useState<WalletState>({ status: 'loading' });
  const latest = useRef(0);

  const load = useCallback(() => {
    const request = ++latest.current;
    return repository.listCards().then((result) => {
      if (request === latest.current) setState(result);
    });
  }, [repository]);

  useEffect(() => {
    document.title = 'Your cards · Card Wallet';
    void load();
    const onStorage = (event: StorageEvent) => {
      // key is null when another tab clears all site storage.
      if (event.key === null || event.key === STORAGE_KEY) void load();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      latest.current += 1; // ignore loads that finish after unmount
      window.removeEventListener('storage', onStorage);
    };
  }, [load]);

  const hasCards = state.status === 200 && state.cards.length > 0;

  return (
    <>
      <PageHeading
        title="Your cards"
        actions={
          hasCards ? (
            <Link to={paths.addCard()} className="btn-primary">
              <PlusIcon />
              Add card
            </Link>
          ) : undefined
        }
      />
      {state.status === 'loading' ? <LoadingState /> : null}
      {state.status === 409 ? <UnreadableWallet onReset={load} /> : null}
      {state.status === 200 ? (
        state.cards.length === 0 ? <EmptyWallet /> : <CardBrowser cards={state.cards} />
      ) : null}
    </>
  );
}

const FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'payment', label: 'Payment' },
  { value: 'loyalty', label: 'Loyalty' },
];

/** Search box + type filter over the in-memory list. No storage read per keystroke. */
function CardBrowser({ cards }: { cards: Card[] }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const searchRef = useRef<HTMLInputElement>(null);

  // The input stays controlled and immediate; filtering runs on the deferred value.
  const deferredQuery = useDeferredValue(query);
  const index = useMemo(() => cards.map((card) => ({ card, key: searchKey(card) })), [cards]);
  const visible = useMemo(() => {
    const q = normaliseQuery(deferredQuery);
    return index
      .filter((entry) => (type === 'all' || entry.card.type === type) && matchesSearch(entry.key, q))
      .map((entry) => entry.card);
  }, [index, deferredQuery, type]);

  const clearFilters = () => {
    setQuery('');
    setType('all');
    searchRef.current?.focus();
  };

  const filtered = deferredQuery.trim() !== '' || type !== 'all';

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="wallet-search" className="mb-1.5 block text-[0.9375rem] font-medium">
            Search
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={searchRef}
              id="wallet-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nickname or issuer"
              autoComplete="off"
              spellCheck={false}
              className="min-h-11 w-full rounded-ctl border border-line bg-surface py-2 pl-10 pr-3 text-base placeholder:text-muted focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/25"
            />
          </div>
        </div>
        <fieldset className="min-w-0 shrink-0">
          <legend className="mb-1.5 text-[0.9375rem] font-medium">Type</legend>
          <div className="flex rounded-ctl border border-line bg-sunken p-1">
            {FILTERS.map((option) => (
              <label key={option.value} className="flex-1 sm:flex-none">
                <input
                  type="radio"
                  name="wallet-type"
                  value={option.value}
                  checked={type === option.value}
                  onChange={() => setType(option.value)}
                  className="peer sr-only"
                />
                <span className="flex min-h-9 cursor-pointer items-center justify-center rounded-[6px] px-4 text-[0.9375rem] font-medium text-muted transition-colors duration-150 hover:text-ink peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-card peer-focus-visible:outline-3 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent">
                  {option.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <p aria-live="polite" className="mb-3 text-[0.8125rem] text-muted">
        {filtered
          ? `Showing ${visible.length} of ${cards.length} ${cards.length === 1 ? 'card' : 'cards'}`
          : `${cards.length} ${cards.length === 1 ? 'card' : 'cards'}, newest first`}
      </p>

      {visible.length === 0 ? (
        <div className="rounded-card border border-line bg-surface px-6 py-10 text-center">
          <h2 className="font-display text-[1.25rem] font-semibold">No cards match</h2>
          <p className="mx-auto mt-2 max-w-[48ch] text-[0.9375rem] text-muted">
            Try another nickname or issuer, or show all card types.
          </p>
          <button type="button" className="btn-secondary mt-5" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <CardGrid cards={visible} />
      )}
    </>
  );
}

/** Memoised so typing re-renders only when the filtered list itself changes. */
const CardGrid = memo(function CardGrid({ cards }: { cards: Card[] }) {
  // Expiry labels use the device's local date at render time.
  const today = new Date();
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Cards" data-testid="card-grid">
      {cards.map((card) => (
        <li key={card.id} className="min-w-0">
          <CardTile card={card} today={today} />
        </li>
      ))}
    </ul>
  );
});

function EmptyWallet() {
  return (
    <section
      aria-labelledby="empty-title"
      className="rounded-card border-2 border-dashed border-brass/60 bg-surface px-6 py-10 text-center sm:px-10 sm:py-14"
    >
      <h2 id="empty-title" className="font-display text-[1.625rem] font-semibold">
        No cards yet
      </h2>
      <p className="mx-auto mt-2 max-w-[52ch] text-muted">
        Keep the everyday details of your payment and loyalty cards in one place: the last four
        digits, expiry dates and membership numbers.
      </p>
      <p className="mx-auto mt-5 flex max-w-[52ch] items-start gap-2 rounded-ctl bg-sunken px-4 py-3 text-left text-[0.9375rem]">
        <InfoIcon className="mt-0.5 shrink-0 text-accent" />
        <span>
          Your cards stay in this browser on this device. If you clear this site&rsquo;s data, they
          are lost.
        </span>
      </p>
      <Link to={paths.addCard()} className="btn-primary mt-6">
        <PlusIcon />
        Add card
      </Link>
    </section>
  );
}

/** Stored data could not be read. Nothing is erased unless the user confirms a reset. */
function UnreadableWallet({ onReset }: { onReset: () => Promise<void> }) {
  const repository = useRepository();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setFailed(false);
  };

  const confirm = async () => {
    setBusy(true);
    const result = await repository.resetWallet();
    setBusy(false);
    if (result.status === 200) {
      setOpen(false);
      showToast('Wallet reset');
      await onReset();
    } else {
      setFailed(true);
    }
  };

  return (
    <section
      aria-labelledby="unreadable-title"
      className="max-w-2xl rounded-card border border-danger/40 bg-surface px-6 py-8 sm:px-8"
    >
      <div className="flex items-start gap-3">
        <AlertIcon className="mt-1 shrink-0 text-danger" />
        <div className="min-w-0">
          <h2 id="unreadable-title" className="font-display text-[1.375rem] font-semibold">
            Couldn&rsquo;t load your cards
          </h2>
          <p className="mt-2 max-w-[60ch] text-muted">
            The card data saved in this browser can&rsquo;t be read, so nothing has been changed.
            Resetting the wallet erases that data and starts an empty wallet.
          </p>
          <button type="button" className="btn-secondary mt-5 text-danger" onClick={() => setOpen(true)}>
            Reset wallet
          </button>
        </div>
      </div>
      <Dialog
        open={open}
        onClose={close}
        title="Reset your wallet?"
        description="This permanently erases all card data saved in this browser. It can’t be undone."
        initialFocusRef={cancelRef}
        alert
      >
        {failed ? (
          <p role="alert" className="mt-4 flex items-start gap-2 text-[0.9375rem] text-danger">
            <AlertIcon className="mt-0.5 shrink-0" />
            Couldn&rsquo;t reset the wallet. Your browser blocked the change, so nothing was erased.
          </p>
        ) : null}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button ref={cancelRef} type="button" className="btn-secondary" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={() => void confirm()} disabled={busy}>
            Reset wallet
          </button>
        </div>
      </Dialog>
    </section>
  );
}
