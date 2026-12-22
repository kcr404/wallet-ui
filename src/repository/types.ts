import type { Card, CardInput } from '../domain/card';

/**
 * The single storage module's interface. It is shaped like the REST contract
 * (status codes mirror the HTTP responses), so a future API client can replace
 * the localStorage adapter without changing any screen.
 */
export type ListCardsResult = { status: 200; cards: Card[] } | { status: 409 };
export type GetCardResult = { status: 200; card: Card } | { status: 404 } | { status: 409 };
export type FindDuplicateResult = { status: 200; card: Card } | { status: 204 } | { status: 409 };
export type FieldErrors = Partial<Record<string, string>>;
export type CreateCardResult =
  | { status: 201; card: Card }
  | { status: 400; errors: FieldErrors }
  | { status: 409 }
  | { status: 507 };
export type UpdateCardResult =
  | { status: 200; card: Card }
  | { status: 400; errors: FieldErrors }
  | { status: 404 }
  | { status: 409 }
  | { status: 507 };
export type DeleteCardResult = { status: 204 } | { status: 404 } | { status: 409 } | { status: 507 };
export type ResetWalletResult = { status: 200 } | { status: 507 };

export interface CardRepository {
  listCards(): Promise<ListCardsResult>;
  getCard(id: string): Promise<GetCardResult>;
  findDuplicateCard(candidate: CardInput): Promise<FindDuplicateResult>;
  createCard(input: CardInput): Promise<CreateCardResult>;
  updateCard(id: string, input: CardInput): Promise<UpdateCardResult>;
  deleteCard(id: string): Promise<DeleteCardResult>;
  resetWallet(): Promise<ResetWalletResult>;
}
