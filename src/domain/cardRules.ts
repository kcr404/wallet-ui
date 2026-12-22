import type { Card, CardInput, CardNetwork, CardType, PaymentKind } from './card';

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

/* ------------------------------------------------------------------------ */
/* Field validators (field table). Used by the card form on blur and save.  */
/* ------------------------------------------------------------------------ */

export const PAYMENT_KINDS: readonly PaymentKind[] = ['credit', 'debit'];
export const KIND_LABELS: Record<PaymentKind, string> = { credit: 'Credit', debit: 'Debit' };
export const NETWORKS: readonly CardNetwork[] = ['visa', 'mastercard', 'rupay', 'amex', 'other'];

/**
 * What the form holds while the user edits: every field as typed (strings),
 * for both types, so switching type and back keeps what was entered.
 */
export interface CardDraft {
  type: CardType;
  nickname: string;
  issuer: string;
  colour: string;
  note: string;
  kind: PaymentKind | '';
  network: CardNetwork | '';
  last4: string;
  expiry: string;
  nameOnCard: string;
  loyaltyNumber: string;
}

export type DraftField = Exclude<keyof CardDraft, 'type'>;
export type DraftErrors = Partial<Record<DraftField, string>>;

/** Error messages from the field table. Colour has none: a value is always set. */
export const FIELD_MESSAGES = {
  nickname: 'Enter a nickname of up to 30 characters',
  issuer: 'Enter the bank or store name',
  kind: 'Choose credit or debit',
  network: 'Choose a card network',
  last4: 'Enter only the last 4 digits',
  expiry: 'Enter expiry as MM/YY',
  nameOnCard: 'Use up to 40 characters',
  loyaltyNumber: 'Enter a valid loyalty number',
  note: 'Use up to 200 characters',
} as const satisfies Partial<Record<DraftField, string>>;

/** Fields that apply to each type, in form (DOM) order. */
const FIELDS_BY_TYPE: Record<CardType, readonly DraftField[]> = {
  payment: ['nickname', 'issuer', 'kind', 'network', 'last4', 'expiry', 'nameOnCard', 'colour', 'note'],
  loyalty: ['nickname', 'issuer', 'loyaltyNumber', 'colour', 'note'],
};

export function fieldsForType(type: CardType): readonly DraftField[] {
  return FIELDS_BY_TYPE[type];
}

export function emptyDraft(type: CardType = 'payment'): CardDraft {
  return {
    type,
    nickname: '',
    issuer: '',
    colour: COLOUR_PRESETS[0].key,
    note: '',
    kind: '',
    network: '',
    last4: '',
    expiry: '',
    nameOnCard: '',
    loyaltyNumber: '',
  };
}

/** A stored card as form values (Edit). The colour key is kept even when unknown. */
export function draftFromCard(card: Card): CardDraft {
  const draft = { ...emptyDraft(card.type), nickname: card.nickname, issuer: card.issuer, colour: card.colour, note: card.note ?? '' };
  if (card.type === 'payment') {
    return {
      ...draft,
      kind: card.kind,
      network: card.network,
      last4: card.last4,
      expiry: formatExpiry(card.expiryMonth, card.expiryYear),
      nameOnCard: card.nameOnCard ?? '',
    };
  }
  return { ...draft, loyaltyNumber: card.loyaltyNumber };
}

const LAST4_RE = /^\d{4}$/;
const EXPIRY_RE = /^(\d{2})\/(\d{2})$/;
const LOYALTY_RE = /^[A-Za-z0-9 -]{4,30}$/;

/** MM/YY → month 1-12 and four-digit year (YY becomes 20YY); null when malformed. Past dates are fine. */
export function parseExpiry(value: string): { month: number; year: number } | null {
  const match = EXPIRY_RE.exec(value.trim());
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  return { month, year: 2000 + Number(match[2]) };
}

const within = (value: string, min: number, max: number) => {
  const length = value.trim().length;
  return length >= min && length <= max;
};

/** Validates one field of the draft; returns its message or null when valid. */
export function validateField(field: DraftField, draft: CardDraft): string | null {
  const ok = (() => {
    switch (field) {
      case 'nickname':
        return within(draft.nickname, 1, 30);
      case 'issuer':
        return within(draft.issuer, 1, 40);
      case 'kind':
        return (PAYMENT_KINDS as readonly string[]).includes(draft.kind);
      case 'network':
        return (NETWORKS as readonly string[]).includes(draft.network);
      case 'last4':
        // Longer input is rejected, never truncated.
        return LAST4_RE.test(draft.last4.trim());
      case 'expiry':
        return parseExpiry(draft.expiry) !== null;
      case 'nameOnCard':
        return within(draft.nameOnCard, 0, 40);
      case 'loyaltyNumber':
        return LOYALTY_RE.test(draft.loyaltyNumber.trim());
      case 'note':
        return within(draft.note, 0, 200);
      case 'colour':
        return true;
    }
  })();
  return ok ? null : ((FIELD_MESSAGES as Partial<Record<DraftField, string>>)[field] ?? null);
}

export type DraftResult = { ok: true; input: CardInput } | { ok: false; errors: DraftErrors };

/**
 * Validates every field for the draft's type and builds the trimmed input.
 * Fields of the other type are neither validated nor included.
 */
export function validateDraft(draft: CardDraft): DraftResult {
  const errors: DraftErrors = {};
  for (const field of fieldsForType(draft.type)) {
    const message = validateField(field, draft);
    if (message) errors[field] = message;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const optional = (value: string) => (value.trim() === '' ? null : value.trim());
  const base = {
    nickname: draft.nickname.trim(),
    issuer: draft.issuer.trim(),
    colour: draft.colour,
    note: optional(draft.note),
  };
  if (draft.type === 'loyalty') {
    return { ok: true, input: { ...base, type: 'loyalty', loyaltyNumber: draft.loyaltyNumber.trim() } };
  }
  const expiry = parseExpiry(draft.expiry) as { month: number; year: number };
  return {
    ok: true,
    input: {
      ...base,
      type: 'payment',
      kind: draft.kind as PaymentKind,
      network: draft.network as CardNetwork,
      last4: draft.last4.trim(),
      expiryMonth: expiry.month,
      expiryYear: expiry.year,
      nameOnCard: optional(draft.nameOnCard),
    },
  };
}
