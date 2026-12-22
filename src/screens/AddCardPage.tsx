import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardForm, type CardFormOutcome } from '../components/CardForm';
import { useToast } from '../components/Toast';
import type { CardInput } from '../domain/card';
import { useRepository } from '../repository/RepositoryContext';
import { paths } from '../routes/paths';
import { PageHeading, SaveFailedNotice } from './PageHeading';

/**
 * Add card: the shared card form, stored with createCard. Success is shown
 * only after the repository returns 201.
 */
export function AddCardPage() {
  const repository = useRepository();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = 'Add a card · Card Wallet';
  }, []);

  async function save(input: CardInput): Promise<CardFormOutcome> {
    setFailed(false);
    const result = await repository.createCard(input);
    if (result.status === 201) {
      navigate(paths.wallet());
      showToast('Card saved');
      return { ok: true };
    }
    if (result.status === 400) return { ok: false, errors: result.errors };
    setFailed(true);
    return { ok: false };
  }

  return (
    <>
      <PageHeading title="Add a card" backTo={paths.wallet()} backLabel="Your cards" />
      <CardForm
        cancelTo={paths.wallet()}
        onSubmit={save}
        status={failed ? <SaveFailedNotice /> : null}
      />
    </>
  );
}
