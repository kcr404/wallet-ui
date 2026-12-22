import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { paths } from '../routes/paths';
import { NotFoundPage } from './NotFoundPage';
import { LoadingState, PageHeading, UnreadableState } from './PageHeading';
import { useCard } from './useCard';

/** Edit card skeleton: loads the card by id, Not found for unknown ids. The form is added later. */
export function EditCardPage() {
  const { id } = useParams();
  const state = useCard(id);

  useEffect(() => {
    document.title = 'Edit card · Card Wallet';
  }, []);

  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 404) return <NotFoundPage />;
  if (state.status === 409) return <UnreadableState />;

  return (
    <PageHeading
      title={<>Edit {state.card.nickname}</>}
      backTo={paths.card(state.card.id)}
      backLabel="Card details"
    />
  );
}
