import type { Card } from '../domain/card';
import {
  EXPIRY_LABEL_TEXT,
  NETWORK_LABELS,
  TYPE_LABELS,
  colourPreset,
  expiryLabel,
  parseExpiry,
  type CardDraft,
} from '../domain/cardRules';
import { AlertIcon, ClockIcon } from './Icons';

/**
 * Live preview of the card being added or edited, drawn like a wallet tile
 * from the current form values. Text is rendered as plain React children.
 */
export function CardPreview({ draft, today = new Date() }: { draft: CardDraft; today?: Date }) {
  const preset = colourPreset(draft.colour);
  const nickname = draft.nickname.trim();
  const issuer = draft.issuer.trim();
  const expiry = draft.type === 'payment' ? parseExpiry(draft.expiry) : null;
  const label = expiry
    ? expiryLabel({ type: 'payment', expiryMonth: expiry.month, expiryYear: expiry.year } as Card, today)
    : null;
  const digits = draft.last4.trim();

  return (
    <figure aria-labelledby="card-preview-caption" className="m-0">
      <figcaption
        id="card-preview-caption"
        className="mb-2 text-[0.8125rem] font-medium uppercase tracking-wider text-muted"
      >
        Preview
      </figcaption>
      <div
        data-testid="card-preview"
        data-colour={preset.key}
        className={`relative flex min-h-44 w-full flex-col overflow-hidden rounded-card p-5 shadow-card transition-colors duration-200 sm:aspect-[1.586] ${preset.face}`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-white/10"
        />
        <span className="relative flex items-start justify-between gap-3 text-[0.8125rem] font-medium">
          <span className={`min-w-0 truncate ${issuer ? 'opacity-90' : 'opacity-80'}`} data-testid="preview-issuer">
            {issuer || 'Bank or store'}
          </span>
          <span className="shrink-0 rounded-full border border-current/30 px-2 py-0.5 text-[0.75rem] uppercase tracking-wider">
            {TYPE_LABELS[draft.type]}
          </span>
        </span>

        <span
          className={`relative mt-3 block break-words font-display text-[1.375rem] font-semibold leading-tight ${nickname ? '' : 'opacity-80'}`}
          data-testid="preview-nickname"
        >
          {draft.nickname || 'Card nickname'}
        </span>

        {label ? (
          <span
            className={`relative mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[0.8125rem] font-semibold ${
              label === 'expired' ? 'text-danger' : 'text-warning'
            }`}
          >
            {label === 'expired' ? <AlertIcon width={16} height={16} /> : <ClockIcon width={16} height={16} />}
            {EXPIRY_LABEL_TEXT[label]}
          </span>
        ) : null}

        {draft.type === 'payment' ? (
          <span className="relative mt-auto flex items-end justify-between gap-3 pt-3">
            <span className="min-w-0 truncate font-mono text-[1.0625rem] tracking-wider tabular-nums">
              <span className="sr-only">Last four digits </span>
              <span aria-hidden="true">•••• </span>
              {digits || <span className="opacity-80">0000</span>}
            </span>
            <span className="flex shrink-0 flex-col items-end text-right leading-tight">
              <span className="text-[0.8125rem] font-semibold">
                {draft.network ? NETWORK_LABELS[draft.network] : <span className="opacity-80">Network</span>}
              </span>
              <span className="font-mono text-[0.8125rem] tabular-nums opacity-90">
                <span className="sr-only">Expiry </span>
                {expiry ? draft.expiry.trim() : <span className="opacity-80">MM/YY</span>}
              </span>
            </span>
          </span>
        ) : (
          <span className="relative mt-auto pt-3 text-[0.8125rem] opacity-80">Loyalty card</span>
        )}
      </div>
    </figure>
  );
}
