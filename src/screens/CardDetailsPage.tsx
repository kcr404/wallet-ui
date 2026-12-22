import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Dialog } from '../components/Dialog';
import { AlertIcon, CheckIcon, ClockIcon, CopyIcon, PencilIcon, TrashIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import type { Card } from '../domain/card';
import {
  EXPIRY_LABEL_TEXT,
  KIND_LABELS,
  NETWORK_LABELS,
  TYPE_LABELS,
  colourPreset,
  expiryLabel,
  formatExpiry,
} from '../domain/cardRules';
import { useRepository } from '../repository/RepositoryContext';
import type { DeleteCardResult } from '../repository/types';
import { paths } from '../routes/paths';
import { copyLoyaltyNumber } from './copyLoyaltyNumber';
import { NotFoundPage } from './NotFoundPage';
import { LoadingState, PageHeading, UnreadableState } from './PageHeading';
import { useCard } from './useCard';

export const COPY_DENIED_MESSAGE = 'Couldn’t copy. Your browser blocked the clipboard; select the number to copy it.';
const COPIED_ICON_MS = 2000;

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function formatDate(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date);
}

/**
 * Card details: every saved field as plain text (empty optionals omitted),
 * Edit and Delete actions, the loyalty copy button and the delete dialog.
 * An unknown or deleted id renders Not found.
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
  return <CardDetails card={state.card} />;
}

function CardDetails({ card }: { card: Card }) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <PageHeading
        title={card.nickname}
        backTo={paths.wallet()}
        backLabel="Your cards"
        actions={
          <div className="flex flex-wrap gap-3">
            <Link to={paths.editCard(card.id)} className="btn-secondary">
              <PencilIcon />
              Edit
            </Link>
            <button type="button" className="btn-secondary text-danger" onClick={() => setDeleteOpen(true)}>
              <TrashIcon />
              Delete
            </button>
          </div>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
        <CardFace card={card} />
        <FieldList card={card} />
      </div>

      <DeleteCardDialog card={card} open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </>
  );
}

/** Decorative face of the card; everything on it is repeated in the field list. */
function CardFace({ card }: { card: Card }) {
  const preset = colourPreset(card.colour);
  return (
    <div
      aria-hidden="true"
      data-testid="details-face"
      className={`relative hidden min-h-44 w-full flex-col sm:flex overflow-hidden rounded-card p-5 shadow-card sm:aspect-[1.586] sm:max-w-sm lg:max-w-none ${preset.face}`}
    >
      <span className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-white/10" />
      <span className="relative flex items-start justify-between gap-3 text-[0.8125rem] font-medium">
        <span className="min-w-0 truncate opacity-90">{card.issuer}</span>
        <span className="shrink-0 rounded-full border border-current/30 px-2 py-0.5 text-[0.75rem] uppercase tracking-wider">
          {TYPE_LABELS[card.type]}
        </span>
      </span>
      <span className="relative mt-3 block break-words font-display text-[1.375rem] font-semibold leading-tight">
        {card.nickname}
      </span>
      {card.type === 'payment' ? (
        <span className="relative mt-auto flex items-end justify-between gap-3 pt-3">
          <span className="font-mono text-[1.0625rem] tracking-wider tabular-nums">•••• {card.last4}</span>
          <span className="flex shrink-0 flex-col items-end text-right leading-tight">
            <span className="text-[0.8125rem] font-semibold">{NETWORK_LABELS[card.network]}</span>
            <span className="font-mono text-[0.8125rem] tabular-nums opacity-90">
              {formatExpiry(card.expiryMonth, card.expiryYear)}
            </span>
          </span>
        </span>
      ) : (
        <span className="relative mt-auto break-all pt-3 font-mono text-[1.0625rem] tracking-wider tabular-nums">
          {card.loyaltyNumber}
        </span>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-3 last:border-b-0 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[0.9375rem] font-medium text-muted">{label}</dt>
      <dd className="m-0 min-w-0 break-words">{children}</dd>
    </div>
  );
}

function FieldList({ card }: { card: Card }) {
  const added = formatDate(card.createdAt);
  const changed = formatDate(card.updatedAt);
  const label = expiryLabel(card, new Date());

  return (
    <div className="min-w-0">
      {card.type === 'loyalty' ? <LoyaltyNumber card={card} /> : null}
      <dl className="m-0 rounded-card border border-line bg-surface px-5">
        <Row label="Type">{TYPE_LABELS[card.type]}</Row>
        <Row label="Bank or store">{card.issuer}</Row>
        {card.type === 'payment' ? (
          <>
            <Row label="Kind">{KIND_LABELS[card.kind]}</Row>
            <Row label="Network">{NETWORK_LABELS[card.network]}</Row>
            <Row label="Last 4 digits">
              <span className="font-mono tabular-nums">{card.last4}</span>
            </Row>
            <Row label="Expiry">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono tabular-nums">{formatExpiry(card.expiryMonth, card.expiryYear)}</span>
                {label ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full bg-sunken px-2.5 py-0.5 text-[0.8125rem] font-semibold ${
                      label === 'expired' ? 'text-danger' : 'text-warning'
                    }`}
                  >
                    {label === 'expired' ? <AlertIcon width={16} height={16} /> : <ClockIcon width={16} height={16} />}
                    {EXPIRY_LABEL_TEXT[label]}
                  </span>
                ) : null}
              </span>
            </Row>
            {card.nameOnCard ? <Row label="Name on card">{card.nameOnCard}</Row> : null}
          </>
        ) : null}
        <Row label="Colour">{colourPreset(card.colour).label}</Row>
        {card.note ? (
          <Row label="Note">
            <span className="whitespace-pre-line">{card.note}</span>
          </Row>
        ) : null}
        {added ? <Row label="Added">{added}</Row> : null}
        {changed ? <Row label="Last changed">{changed}</Row> : null}
      </dl>
    </div>
  );
}

/** The full loyalty number with its one-button copy; outcome goes to the polite live region. */
function LoyaltyNumber({ card }: { card: Extract<Card, { type: 'loyalty' }> }) {
  const repository = useRepository();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_ICON_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    setBusy(true);
    const result = await copyLoyaltyNumber(repository, card.id);
    setBusy(false);
    if (result.status === 200) {
      setCopied(true);
      showToast('Copied');
    } else {
      setCopied(false);
      showToast(result.status === 403 ? COPY_DENIED_MESSAGE : 'Couldn’t copy this number.', 'error');
    }
  };

  return (
    <section
      aria-labelledby="loyalty-number-label"
      className="mb-6 flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="min-w-0">
        <h2 id="loyalty-number-label" className="text-[0.8125rem] font-medium uppercase tracking-wider text-muted">
          Loyalty number
        </h2>
        <p className="mt-1 break-all font-mono text-[1.625rem] leading-tight tracking-wide tabular-nums" data-testid="loyalty-number">
          {card.loyaltyNumber}
        </p>
      </div>
      <button type="button" className="btn-primary shrink-0" onClick={() => void copy()} disabled={busy}>
        {copied ? <CheckIcon /> : <CopyIcon />}
        Copy number
      </button>
    </section>
  );
}

const DELETE_ERRORS: Record<Exclude<DeleteCardResult['status'], 204 | 404>, string> = {
  507: 'Couldn’t delete this card. Your browser blocked the change, so the card is still saved.',
  409: 'Couldn’t delete this card because the saved wallet can’t be read. Nothing was changed.',
};

/** Confirms a permanent delete. Cancel, Escape and the backdrop keep the card; focus returns to Delete. */
function DeleteCardDialog({ card, open, onClose }: { card: Card; open: boolean; onClose: () => void }) {
  const repository = useRepository();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const deletingRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (deletingRef.current) return;
    setError(null);
    onClose();
  };

  const confirm = async () => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setBusy(true);
    setError(null);
    const result = await repository.deleteCard(card.id);
    if (result.status === 204) {
      // Success is shown only after the repository confirms the write.
      showToast('Card deleted');
      navigate(paths.wallet());
      return;
    }
    deletingRef.current = false;
    setBusy(false);
    if (result.status === 404) {
      // Already gone (e.g. deleted in another tab): nothing left to show here.
      navigate(paths.wallet());
      return;
    }
    setError(DELETE_ERRORS[result.status]);
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Delete this card?"
      description={
        <>
          <span className="font-semibold text-ink">{card.nickname}</span> will be removed from this browser
          permanently. This can&rsquo;t be undone.
        </>
      }
      initialFocusRef={cancelRef}
      alert
    >
      {error ? (
        <p role="alert" className="mt-4 flex items-start gap-2 text-[0.9375rem] text-danger">
          <AlertIcon className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button ref={cancelRef} type="button" className="btn-secondary" onClick={close} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn-danger" onClick={() => void confirm()} disabled={busy}>
          {busy ? 'Deleting…' : 'Delete card'}
        </button>
      </div>
    </Dialog>
  );
}
