import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusIcon } from '../components/Icons';
import type { ListCardsResult } from '../repository/types';
import { useRepository } from '../repository/RepositoryContext';
import { paths } from '../routes/paths';
import { LoadingState, PageHeading, UnreadableState } from './PageHeading';

/**
 * Wallet screen skeleton: loads the list through the repository and links each
 * card by id. Search, filter, tiles, empty and reset states are added by the
 * Wallet screen work.
 */
export function WalletPage() {
  const repository = useRepository();
  const [state, setState] = useState<{ status: 'loading' } | ListCardsResult>({ status: 'loading' });

  useEffect(() => {
    document.title = 'Your cards · Card Wallet';
    let active = true;
    repository.listCards().then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [repository]);

  return (
    <>
      <PageHeading
        title="Your cards"
        actions={
          <Link to={paths.addCard()} className="btn-primary">
            <PlusIcon />
            Add card
          </Link>
        }
      />
      {state.status === 'loading' ? <LoadingState /> : null}
      {state.status === 409 ? <UnreadableState /> : null}
      {state.status === 200 ? (
        state.cards.length === 0 ? (
          <p className="text-muted">No cards yet.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Cards">
            {state.cards.map((card) => (
              <li key={card.id}>
                <Link
                  to={paths.card(card.id)}
                  className="block rounded-card bg-surface p-5 shadow-card hover:bg-sunken"
                >
                  <span className="block truncate font-display text-lg font-semibold">{card.nickname}</span>
                  <span className="mt-1 block truncate text-[0.9375rem] text-muted">{card.issuer}</span>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </>
  );
}
