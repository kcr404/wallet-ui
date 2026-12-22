import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardForm, type CardFormOutcome } from '../components/CardForm';
import { Dialog } from '../components/Dialog';
import { useToast } from '../components/Toast';
import type { Card, CardInput } from '../domain/card';
import { TYPE_LABELS, emptyDraft } from '../domain/cardRules';
import { useRepository } from '../repository/RepositoryContext';
import { paths } from '../routes/paths';
import { PageHeading, SaveFailedNotice } from './PageHeading';
import { useDraftDirty, useUnsavedChangesGuard } from './useUnsavedChangesGuard';

/**
 * Add card: the shared card form. On Save it first asks the repository for a
 * matching card (findDuplicateCard); a match opens a non-blocking warning the
 * user can continue past. Then createCard stores it. Success ("Card saved" and
 * the return to the Wallet) is shown only after the repository returns 201.
 */
export function AddCardPage() {
  const repository = useRepository();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [failed, setFailed] = useState(false);
  const [duplicate, setDuplicate] = useState<Card | null>(null);
  const decide = useRef<((proceed: boolean) => void) | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const [initial] = useState(() => emptyDraft());
  const [dirty, onDraftChange] = useDraftDirty(initial);
  const guard = useUnsavedChangesGuard(dirty);

  useEffect(() => {
    document.title = 'Add a card · Card Wallet';
    // Leaving with the warning open must not leave a pending save behind.
    return () => decide.current?.(false);
  }, []);

  /** Opens the duplicate warning and resolves with the user's choice. */
  function confirmDuplicate(match: Card): Promise<boolean> {
    return new Promise((resolve) => {
      decide.current = (proceed) => {
        decide.current = null;
        setDuplicate(null);
        resolve(proceed);
      };
      setDuplicate(match);
    });
  }

  async function save(input: CardInput): Promise<CardFormOutcome> {
    setFailed(false);
    const check = await repository.findDuplicateCard(input);
    // A 409 here falls through: createCard reports the unreadable wallet itself.
    if (check.status === 200 && !(await confirmDuplicate(check.card))) return { ok: false };

    const result = await repository.createCard(input);
    if (result.status === 201) {
      guard.allowLeave();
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
        initial={initial}
        cancelTo={paths.wallet()}
        onSubmit={save}
        onDraftChange={onDraftChange}
        status={failed ? <SaveFailedNotice /> : null}
      />
      {guard.dialog}
      <Dialog
        open={duplicate !== null}
        onClose={() => decide.current?.(false)}
        title="You may already have this card"
        initialFocusRef={backRef}
        description={
          duplicate ? (
            <>
              <p>
                Your wallet already has a {TYPE_LABELS[duplicate.type].toLowerCase()} card from{' '}
                <span className="font-semibold text-ink">{duplicate.issuer}</span>{' '}
                {duplicate.type === 'payment' ? (
                  <>
                    ending <span className="font-mono tabular-nums text-ink">{duplicate.last4}</span>
                  </>
                ) : (
                  <>
                    with number <span className="font-mono text-ink">{duplicate.loyaltyNumber}</span>
                  </>
                )}
                , saved as &ldquo;<span className="text-ink">{duplicate.nickname}</span>&rdquo;.
              </p>
              <p className="mt-2">You can still save this one as a separate card.</p>
            </>
          ) : null
        }
      >
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button ref={backRef} type="button" className="btn-secondary" onClick={() => decide.current?.(false)}>
            Go back
          </button>
          <button type="button" className="btn-primary" onClick={() => decide.current?.(true)}>
            Save anyway
          </button>
        </div>
      </Dialog>
    </>
  );
}
