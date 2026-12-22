import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useBlocker, type BlockerFunction } from 'react-router-dom';
import { Dialog } from '../components/Dialog';
import type { CardDraft } from '../domain/cardRules';

/**
 * Tracks whether the form differs from its starting values. Pass the returned
 * callback to CardForm's onDraftChange. Typing a value back to the original
 * makes the form clean again.
 */
export function useDraftDirty(initial: CardDraft): [boolean, (draft: CardDraft) => void] {
  const [start] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const onDraftChange = useCallback(
    (draft: CardDraft) =>
      setDirty((Object.keys(start) as (keyof CardDraft)[]).some((key) => draft[key] !== start[key])),
    [start],
  );
  return [dirty, onDraftChange];
}

export interface UnsavedChangesGuard {
  /** The leave confirmation; render it once in the screen. */
  dialog: ReactNode;
  /** Call right before navigating away after a successful save, so that navigation is not blocked. */
  allowLeave: () => void;
}

/**
 * Asks before leaving a form with unsaved changes. In-app navigation (Cancel,
 * links, the browser back/forward buttons) is held by the router's useBlocker
 * and confirmed in our own dialog; closing or reloading the tab triggers the
 * browser's own leave prompt through beforeunload.
 */
export function useUnsavedChangesGuard(dirty: boolean): UnsavedChangesGuard {
  const allowed = useRef(false);

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !allowed.current &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
    [dirty],
  );
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older WebKit and Chromium only prompt when returnValue is set.
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const keepRef = useRef<HTMLButtonElement>(null);
  const stay = () => {
    if (blocker.state === 'blocked') blocker.reset();
  };
  const leave = () => {
    if (blocker.state === 'blocked') blocker.proceed();
  };

  const dialog = (
    <Dialog
      open={blocker.state === 'blocked'}
      onClose={stay}
      alert
      title="Discard your changes?"
      initialFocusRef={keepRef}
      description={<p>You haven&rsquo;t saved your changes to this card. If you leave now, they&rsquo;ll be lost.</p>}
    >
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button ref={keepRef} type="button" className="btn-secondary" onClick={stay}>
          Keep editing
        </button>
        <button type="button" className="btn-danger" onClick={leave}>
          Discard changes
        </button>
      </div>
    </Dialog>
  );

  const allowLeave = useCallback(() => {
    allowed.current = true;
  }, []);

  return { dialog, allowLeave };
}
