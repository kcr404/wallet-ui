import type { CardRepository } from '../repository/types';

/**
 * Result of the copy-loyalty-number client action, status-coded like the
 * contract: 200 copied, 403 clipboard denied or unavailable, 404 no such card,
 * 409 the card is a payment card (it has no copy button).
 */
export type CopyLoyaltyNumberResult = { status: 200 } | { status: 403 } | { status: 404 } | { status: 409 };

export interface ClipboardWriter {
  writeText(text: string): Promise<void>;
}

function browserClipboard(): ClipboardWriter | undefined {
  return typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
}

/**
 * Loads the card by id through the repository and writes its exact loyalty
 * number to the clipboard. Never throws; the caller announces the outcome.
 */
export async function copyLoyaltyNumber(
  repository: CardRepository,
  id: string,
  clipboard: ClipboardWriter | null | undefined = browserClipboard(),
): Promise<CopyLoyaltyNumberResult> {
  const found = await repository.getCard(id);
  // An unreadable wallet has no card to copy from, so it reads as "no such card".
  if (found.status !== 200) return { status: 404 };
  const { card } = found;
  if (card.type !== 'loyalty') return { status: 409 };
  if (!clipboard || typeof clipboard.writeText !== 'function') return { status: 403 };
  try {
    await clipboard.writeText(card.loyaltyNumber);
    return { status: 200 };
  } catch {
    return { status: 403 };
  }
}
