import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Card } from '../domain/card';
import {
  EXPIRY_LABEL_TEXT,
  NETWORK_LABELS,
  TYPE_LABELS,
  colourPreset,
  expiryLabel,
  formatExpiry,
} from '../domain/cardRules';
import { paths } from '../routes/paths';
import { AlertIcon, ClockIcon } from './Icons';

/**
 * A card in the Wallet list: a link shaped like a physical card, filled with
 * the card's colour preset. Payment cards show last four, network and expiry
 * (plus an expiry label); loyalty cards never show their number here.
 */
export const CardTile = memo(function CardTile({ card, today }: { card: Card; today: Date }) {
  const preset = colourPreset(card.colour);
  const label = expiryLabel(card, today);

  return (
    <Link
      to={paths.card(card.id)}
      className={`group relative flex min-h-40 w-full sm:aspect-[1.586] flex-col overflow-hidden rounded-card p-5 shadow-card transition-[transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:shadow-dialog ${preset.face}`}
      data-testid="card-tile"
    >
      {/* Soft sheen so the face reads as a physical card, not a flat box. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-white/10"
      />
      <span className="relative flex items-start justify-between gap-3 text-[0.8125rem] font-medium">
        <span className="min-w-0 truncate opacity-90">{card.issuer}</span>
        <span className="shrink-0 rounded-full border border-current/30 px-2 py-0.5 text-[0.75rem] uppercase tracking-wider">
          {TYPE_LABELS[card.type]}
        </span>
      </span>

      <span className="relative mt-3 block truncate font-display text-[1.375rem] font-semibold leading-tight">
        {card.nickname}
      </span>

      {label ? (
        <span
          className={`relative mt-2 inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold ${
            label === 'expired' ? 'bg-surface text-danger' : 'bg-surface text-warning'
          }`}
        >
          {label === 'expired' ? (
            <AlertIcon width={16} height={16} />
          ) : (
            <ClockIcon width={16} height={16} />
          )}
          {EXPIRY_LABEL_TEXT[label]}
        </span>
      ) : null}

      {card.type === 'payment' ? (
        <span className="relative mt-auto flex items-end justify-between gap-3 pt-3">
          <span className="font-mono text-[1.0625rem] tracking-wider tabular-nums">
            <span className="sr-only">Last four digits </span>
            <span aria-hidden="true">•••• </span>
            {card.last4}
          </span>
          <span className="flex shrink-0 flex-col items-end text-right leading-tight">
            <span className="text-[0.8125rem] font-semibold">{NETWORK_LABELS[card.network]}</span>
            <span className="font-mono text-[0.8125rem] tabular-nums opacity-90">
              <span className="sr-only">Expiry </span>
              {formatExpiry(card.expiryMonth, card.expiryYear)}
            </span>
          </span>
        </span>
      ) : (
        // The loyalty number is shown only on Card details, never on the tile.
        <span className="relative mt-auto pt-3 text-[0.8125rem] opacity-80">Open to see the number</span>
      )}
    </Link>
  );
});
