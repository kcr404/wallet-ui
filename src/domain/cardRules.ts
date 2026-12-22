import type { Card, CardNetwork, CardType } from './card';

/**
 * Pure card rules used by the screens: colour presets, expiry labels and
 * search matching. No storage, DOM or routing.
 *
 * NOTE: minimal stub of the card-rules module (expiry, search and colour
 * fallback only). The card-rules work owns these and adds validators, the
 * schema guard and duplicate matching; keep the exported names when it lands.
 */

export interface ColourPreset {
  key: string;
  label: string;
  /** Tailwind classes for the card face (background + text colour). */
  face: string;
}

/** Six presets; the first is the default and the fallback for unknown keys. */
export const COLOUR_PRESETS: readonly [ColourPreset, ...ColourPreset[]] = [
  { key: 'forest', label: 'Forest', face: 'bg-card-forest text-white' },
  { key: 'navy', label: 'Navy', face: 'bg-card-navy text-white' },
  { key: 'claret', label: 'Claret', face: 'bg-card-claret text-white' },
  { key: 'slate', label: 'Slate', face: 'bg-card-slate text-white' },
  { key: 'brass', label: 'Brass', face: 'bg-card-brass text-ink' },
  { key: 'linen', label: 'Linen', face: 'bg-card-linen text-ink' },
];

/** The preset for a stored colour key; unknown keys display as the first preset. */
export function colourPreset(key: string): ColourPreset {
  return COLOUR_PRESETS.find((p) => p.key === key) ?? COLOUR_PRESETS[0];
}

export const NETWORK_LABELS: Record<CardNetwork, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  rupay: 'RuPay',
  amex: 'Amex',
  other: 'Other network',
};

export const TYPE_LABELS: Record<CardType, string> = {
  payment: 'Payment',
  loyalty: 'Loyalty',
};

/** MM/YY, e.g. 09/28. */
export function formatExpiry(month: number, year: number): string {
  return `${String(month).padStart(2, '0')}/${String(year % 100).padStart(2, '0')}`;
}

export type ExpiryLabel = 'expired' | 'expires-soon' | null;

/**
 * Expiry label from the device's local date.
 * - Expired: today is on or after the 1st of the month after expiry.
 * - Expires soon: today is on or after (last day of expiry month − 30 days).
 * - Loyalty cards never get a label.
 */
export function expiryLabel(card: Card, today: Date = new Date()): ExpiryLabel {
  if (card.type !== 'payment') return null;
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Month index expiryMonth (1-based) is the month after expiry in 0-based terms.
  const firstAfter = new Date(card.expiryYear, card.expiryMonth, 1);
  if (day >= firstAfter) return 'expired';
  const lastDay = new Date(card.expiryYear, card.expiryMonth, 0);
  const soonFrom = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() - 30);
  return day >= soonFrom ? 'expires-soon' : null;
}

export const EXPIRY_LABEL_TEXT: Record<Exclude<ExpiryLabel, null>, string> = {
  expired: 'Expired',
  'expires-soon': 'Expires soon',
};

/** Lower-cased search text for a card: nickname and issuer only. */
export function searchKey(card: Card): string {
  return `${card.nickname.toLowerCase()}\n${card.issuer.toLowerCase()}`;
}

/** Normalises what the user typed for matching against searchKey. */
export function normaliseQuery(query: string): string {
  return query.trim().toLowerCase();
}

/** True when the (normalised) query is empty or occurs in nickname or issuer. */
export function matchesSearch(key: string, normalisedQuery: string): boolean {
  if (normalisedQuery === '') return true;
  const newline = key.indexOf('\n');
  return (
    key.slice(0, newline).includes(normalisedQuery) || key.slice(newline + 1).includes(normalisedQuery)
  );
}
