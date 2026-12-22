import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { paths } from '../routes/paths';
import { NotFoundPage } from './NotFoundPage';
import { LoadingState, PageHeading, UnreadableState } from './PageHeading';
import { useCard } from './useCard';

/**
 * Card details skeleton: loads the card by id and shows Not found for an
 * unknown or deleted id. Fields, copy and delete are added by the details work.
 */
export function CardDetailsPage() {
  const { id } = useParams();
  const state = useCard(id);

  useEffect(() => {
    // The title never contains card data.
    document.title = 'Card details · Card Wallet';
  }, []);

  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 404) return <NotFoundPage />;
  if (state.status === 409) return <UnreadableState />;

  const { card } = state;
  return (
    <PageHeading
      title={card.nickname}
      backTo={paths.wallet()}
      backLabel="Your cards"
      actions={
        <Link to={paths.editCard(card.id)} className="btn-secondary">
          Edit
        </Link>
      }
    />
  );
}
