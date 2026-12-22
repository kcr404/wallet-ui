# Card Wallet

A browser-only wallet for keeping reference records of your payment and loyalty
cards: a nickname, the issuer, the last four digits, expiry or a loyalty number.
It never asks for full card numbers, CVVs or PINs. There is no account, no server
and no sync: everything is stored in this browser's local storage and no card data
leaves the device (the production build forbids all outbound connections with a
Content-Security-Policy).

Screens: Wallet (`/`), Add card (`/cards/new`), Card details (`/cards/:id`),
Edit card (`/cards/:id/edit`) and a Not found page for any other address.
The Wallet screen lists your cards newest first as card-shaped tiles (payment
cards show last four digits, network, expiry and an "Expires soon" or "Expired"
label), with live search by nickname or issuer and an All / Payment / Loyalty
filter. It has an empty state, a no-results state, and a recovery screen with a
confirmed "Reset wallet" action when the saved data can't be read (nothing is
ever erased automatically). It refreshes when the wallet changes in another tab.
Add card and Edit card share one form that shows only the fields for the chosen
type (payment: credit/debit, network, last 4 digits, expiry, name on card;
loyalty: loyalty number; both: nickname, bank or store, colour, note). Each field
is checked when you leave it and all are checked again on save, with a live card
preview beside the form. Saving a new card returns to the Wallet with a
"Card saved" message; if a card of the same type with the same issuer and last
four digits (or loyalty number) already exists, you are warned first and can
still save it. If the browser's storage is full or blocked, you stay on the form
with your input kept and a "Couldn't save this card" message. Edit card opens
with every saved value filled in; the card type can't be changed. Saving or
cancelling returns to Card details. If you have unsaved changes on Add or Edit,
leaving by Cancel, a link or the browser's back button asks you to confirm
first, and closing or reloading the tab triggers the browser's own leave prompt.
Card details shows every saved field as plain text (empty optional fields are
left out), with Edit and Delete buttons. On a loyalty card it shows the full
loyalty number with a "Copy number" button that announces "Copied", or an error
if the browser blocks the clipboard. Delete asks for confirmation in a dialog
that names the card; confirming removes it permanently, returns to the Wallet
and shows "Card deleted". If storage blocks the change, the card stays and an
error is shown. Opening the address of an unknown or deleted card shows Not found.

## Stack
React 18, TypeScript (strict), Vite 6, React Router 6, Tailwind CSS 4.
Tests use Vitest, Testing Library and axe-core.

## Requirements
- Node.js 20 or later and npm.
- No services, databases or environment variables.
- For the Lighthouse check only: a Chrome or Chromium install (set `CHROME_PATH` if it is not found automatically).

## Install
```bash
npm ci
```

## Run locally
```bash
npm run dev
```
Then open http://localhost:5173.

To serve the production build instead:
```bash
npm run build
npm run preview
```
Then open http://localhost:4173.

## Test and check
```bash
npm test             # unit and component tests
npm run lint         # ESLint (bans direct storage access, HTML injection and console calls)
npm run typecheck    # TypeScript strict type check
npm run ci           # lint, type check, tests, build, build checks and bundle size budget
npm run lhci         # Lighthouse: time to interactive ≤ 2 s on simulated 4G, empty and 100-card wallet
```

## Build
```bash
npm run build
```
Output goes to `dist/`. Deploy it to any static host that rewrites unknown paths
to `index.html` (rules are included for Netlify in `public/_redirects` and for
Vercel in `vercel.json`), so that links such as `/cards/<id>` work when opened directly.
