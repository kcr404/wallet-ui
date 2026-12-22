/**
 * Route builders. Card routes are built only from the card's UUID, never from
 * nickname, issuer or digits, so no card data reaches the URL or history.
 */
export const paths = {
  wallet: () => '/',
  addCard: () => '/cards/new',
  card: (id: string) => `/cards/${encodeURIComponent(id)}`,
  editCard: (id: string) => `/cards/${encodeURIComponent(id)}/edit`,
} as const;

/** Every card route matches this: /cards/<36-char UUID> optionally followed by /edit. */
export const CARD_ROUTE_RE =
  /^\/cards\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\/edit)?$/i;
