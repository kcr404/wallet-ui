/**
 * Card data model. A Card is a discriminated union on `type`: payment-only
 * fields are absent on loyalty cards and the reverse.
 *
 * NOTE: minimal stub. The card-rules module (validators, schema guard, expiry,
 * duplicate and search matching) is built separately and should own/extend
 * these types.
 */
export type CardType = 'payment' | 'loyalty';
export type PaymentKind = 'credit' | 'debit';
export type CardNetwork = 'visa' | 'mastercard' | 'rupay' | 'amex' | 'other';

export interface BaseCard {
  readonly id: string;
  nickname: string;
  issuer: string;
  colour: string;
  note: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PaymentCard extends BaseCard {
  type: 'payment';
  kind: PaymentKind;
  network: CardNetwork;
  last4: string;
  expiryMonth: number;
  expiryYear: number;
  nameOnCard: string | null;
}

export interface LoyaltyCard extends BaseCard {
  type: 'loyalty';
  loyaltyNumber: string;
}

export type Card = PaymentCard | LoyaltyCard;

/** What the screens send to create or update a card: no id or timestamps. */
export type CardInput =
  | Omit<PaymentCard, 'id' | 'createdAt' | 'updatedAt'>
  | Omit<LoyaltyCard, 'id' | 'createdAt' | 'updatedAt'>;

export interface WalletStore {
  version: 1;
  cards: Card[];
}

export const STORAGE_KEY = 'card-wallet';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}
