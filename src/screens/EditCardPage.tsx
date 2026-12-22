import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CardForm, type CardFormOutcome } from '../components/CardForm';
import { useToast } from '../components/Toast';
import type { Card, CardInput } from '../domain/card';
import { TYPE_LABELS, draftFromCard } from '../domain/cardRules';
import { useRepository } from '../repository/RepositoryContext';
import { paths } from '../routes/paths';
import { NotFoundPage } from './NotFoundPage';
import { LoadingState, PageHeading, SaveFailedNotice, UnreadableState } from './PageHeading';
import { useCard } from './useCard';
import { useDraftDirty, useUnsavedChangesGuard } from './useUnsavedChangesGuard';

/** Edit card: the shared form pre-filled from the stored card, type locked. */
export function EditCardPage() {
  const { id } = useParams();
  const state = useCard(id);

  useEffect(() => {
    document.title = 'Edit card · Card Wallet';
  }, []);

  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 404) return <NotFoundPage />;
  if (state.status === 409) return <UnreadableState />;

  return <EditCardForm key={state.card.id} card={state.card} />;
}

function EditCardForm({ card }: { card: Card }) {
  const repository = useRepository();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [failed, setFailed] = useState(false);
  const [initial] = useState(() => draftFromCard(card));
  const [dirty, onDraftChange] = useDraftDirty(initial);
  const guard = useUnsavedChangesGuard(dirty);

  async function save(input: CardInput): Promise<CardFormOutcome> {
    setFailed(false);
    const result = await repository.updateCard(card.id, input);
    if (result.status === 200) {
      guard.allowLeave();
      navigate(paths.card(card.id));
      showToast('Changes saved');
      return { ok: true };
    }
    if (result.status === 400) return { ok: false, errors: result.errors };
    setFailed(true);
    return { ok: false };
  }

  return (
    <>
      <PageHeading title={<>Edit {card.nickname}</>} backTo={paths.card(card.id)} backLabel="Card details" />
      <p className="-mt-5 mb-6 text-[0.9375rem] text-muted">
        {TYPE_LABELS[card.type]} card · the type can&rsquo;t be changed
      </p>
      <CardForm
        initial={initial}
        lockedType={card.type}
        submitLabel="Save changes"
        cancelTo={paths.card(card.id)}
        onSubmit={save}
        onDraftChange={onDraftChange}
        status={failed ? <SaveFailedNotice /> : null}
      />
      {guard.dialog}
    </>
  );
}
