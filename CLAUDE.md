# Card Wallet — guide for coding sessions

Browser-only SPA for reference records of payment and loyalty cards. No backend,
no network calls, all data in one localStorage key (`card-wallet`, `{ version: 1, cards }`).

## Stack
- React 18 + TypeScript (strict) + Vite 6, React Router 6 data router (`createBrowserRouter`).
- Tailwind CSS v4 (`@tailwindcss/vite`), theme tokens in `src/index.css` `@theme`.
- **No Chakra UI / component library**: the 100 KB gzipped JS budget and 2 s TTI
  gate leave no room for it. Build components with native elements + Tailwind tokens.
- Tests: Vitest + jsdom + Testing Library + axe-core (`src/test/setup.ts`).
- Node 20+.

## Layout
- `src/main.tsx` — wires the localStorage repository and browser router.
- `src/app/` — `App` (providers), `routes.tsx` (all routes + `*` Not found), `Layout`, `ErrorScreen` (generic error boundary, logs nothing).
- `src/routes/paths.ts` — route builders. **Always build card URLs with `paths.card(id)` / `paths.editCard(id)`** (UUID only, never names/digits). `CARD_ROUTE_RE` validates them.
- `src/screens/` — one file per screen (Wallet, AddCard, CardDetails, EditCard, NotFound) plus `PageHeading` helpers (`SaveFailedNotice` for a 409/507 save) and `useCard` (loads a card by id; 404 → Not found).
- `src/screens/CardDetailsPage.tsx` — done: decorative card face (`aria-hidden`, hidden below 640 px) + a `<dl>` of every saved field (empty optionals omitted; Added/Last changed dates in en-GB), Edit link, Delete button. Loyalty cards get a "Copy number" button using `copyLoyaltyNumber` (`src/screens/copyLoyaltyNumber.ts`, the copy contract: 200 copied / 403 clipboard denied or missing / 404 no card / 409 payment card) and announce "Copied" or `COPY_DENIED_MESSAGE` via `useToast`. Delete opens an alert `Dialog` ("Delete this card?", names the nickname, Cancel has initial focus, confirm button "Delete card"); 204 → toast "Card deleted" + navigate `/`; 404 → navigate `/`; 507/409 → inline `role="alert"` error, dialog stays open, card kept. Focus returns to Delete on close (Dialog does it).
- `src/screens/AddCardPage.tsx` / `EditCardPage.tsx` — render `CardForm`; Add calls `createCard` (201 → navigate `/` + toast "Card saved"), Edit calls `updateCard` (200 → `paths.card(id)` + toast "Changes saved"); 400 errors go back into the form; anything else shows `SaveFailedNotice` and keeps values. Add first calls `findDuplicateCard`: a 200 opens a "You may already have this card" `Dialog` (Go back = keep form, nothing stored; Save anyway = `createCard`); a 409 falls through to `createCard`. `CardForm` returns focus to Save when saving ends without leaving the screen. Edit pre-fills via `draftFromCard` with `lockedType` and renders `NotFoundPage` for an unknown id (via `useCard`).
- `src/screens/useUnsavedChangesGuard.tsx` — `useDraftDirty(initial)` (pass its callback to `CardForm`'s `onDraftChange`; dirty = draft differs from the starting draft, so typing back to the original is clean) and `useUnsavedChangesGuard(dirty)`: `useBlocker` for Cancel/links/back-forward (shows the "Discard your changes?" alert `Dialog`: Keep editing = `blocker.reset`, Discard changes = `blocker.proceed`) plus a `beforeunload` listener while dirty. Render `guard.dialog` and **call `guard.allowLeave()` right before navigating after a successful save**, or the save's own navigation will be blocked. Only one `useBlocker` may be active at a time.
- `src/components/CardForm.tsx` — the one shared form. Holds a `CardDraft` (all strings, both types, so switching type keeps input); renders only `fieldsForType(type)`; validates a field on blur (radio groups when focus leaves the fieldset) and all fields on save via `validateDraft`; focuses the first invalid field in DOM order; synchronous `savingRef` double-save guard (Save disabled + "Saving…" until the outcome; stays locked on `{ ok: true }`). `lockedType` hides the type choice (Edit). Field ids are `card-<field>`; error elements `card-<field>-error` (`role="alert"`, always in the DOM, linked via `aria-describedby`). Kind, network, type and colour are radio groups (no `<select>`). Last 4 has no `maxLength` (longer input is rejected, not truncated).
- `src/components/CardPreview.tsx` — live preview tile (`data-testid="card-preview"`, `data-colour` = displayed preset key).
- `src/screens/WalletPage.tsx` — done: list (repository order = createdAt desc), controlled search + `useDeferredValue`, memoised lower-cased search index, All/Payment/Loyalty radio filter (state is local, defaults to All), "No cards yet" empty state with browser-storage notice, "No cards match" + Clear filters, "Couldn't load your cards" + confirmed Reset wallet dialog (toast "Wallet reset"), reloads on the window `storage` event for `STORAGE_KEY`. The header Add card button shows only when cards exist (the empty state has its own).
- `src/components/` — shared primitives: `Dialog` (own focus trap, Escape/backdrop close, focus returns to opener, `alert` prop for alertdialog), `Toast` (`ToastProvider` / `useToast`, polite live region, 5 s), `Icons` (inline SVG, `currentColor`), `CardTile` (card-shaped link to `paths.card(id)`; colour preset face, expiry label; never shows the loyalty number; `data-testid="card-tile"`).
- `src/domain/card.ts` — Card types (discriminated union on `type`). **Stub**: card-rules (validators, schema guard, expiry, duplicate/search matching) should own and extend these.
- `src/domain/cardRules.ts` — **partial card-rules stub** used by the UI: `COLOUR_PRESETS` (6 keys: forest, navy, claret, slate, brass, linen; `colourPreset()` falls back to the first), `expiryLabel(card, today)` (local date; Expired from the 1st of the month after expiry, Expires soon from last day of expiry month − 30 days), `formatExpiry` (MM/YY), `searchKey` / `normaliseQuery` / `matchesSearch` (nickname or issuer only), `NETWORK_LABELS`, `TYPE_LABELS`, plus the field validators: `CardDraft`, `emptyDraft`, `draftFromCard`, `fieldsForType` (form order), `FIELD_MESSAGES`, `validateField`, `validateDraft` (strips other-type fields, trims, empty optionals → null, MM/YY → expiryMonth/expiryYear 20YY), `parseExpiry`. The card-rules work should extend this file and keep these names (the repository does not re-validate yet).
- `src/repository/` — the single storage module. `types.ts` = `CardRepository` interface with status-coded results mirroring the REST contract (200/201/204/400/404/409/507). `localStorageRepository.ts` is the **only** file allowed to touch browser storage. `memoryRepository.ts` = in-memory adapter for tests. `walletCore.ts` = shared operations (stub schema guard; no validation yet). `RepositoryContext` injects the repository; screens use `useRepository()`.
- `src/test/` — `renderApp(path, { cards })` renders the whole app on a memory router + memory repository; `axeViolations()`; sample cards; `codebaseRules.test.ts` (static bans).
- `e2e/` — Playwright acceptance suite against the production build (`vite preview`, port `E2E_PORT`, default 4317): `accessibility` (axe on every screen/dialog, labels, error announcement, keyboard-only add/edit/delete, dialog Tab wrap + focus return), `browser-only` (offline, no requests/console leaks, UUID routes, blocked storage, separate contexts, no camera/barcode), `responsive` (column counts at 320/639/640/1023/1024, no 320 px overflow), `search-performance` (100 cards, 4x CPU throttle), `load`, `plain-text` (XSS nickname). `helpers.ts` has seeding/form helpers. `requirements.json` = REQ id → must/should.
- `scripts/release-gate.mjs` (+ pure `release-gate-lib.mjs`, unit-tested by Vitest) — runs Vitest, then `playwright --grep @must` (blocking) and `@should` (warning only); fails if any must REQ in `e2e/requirements.json` has no `@REQ-nnn` tag in a test.
- `lighthouse/` — LHCI config (mobile, simulated 4G, TTI ≤ 2 s, a11y = 1) and seed script (`/#seeded` = 100 cards).
- `scripts/check-build.mjs` — asserts CSP meta with `connect-src 'none'`, no console/debugger in output, one JS bundle.
- `public/_redirects` (Netlify) and `vercel.json` — SPA rewrites to `index.html`.

## Commands
```bash
npm ci                 # install
npm run dev            # dev server (http://localhost:5173)
npm test               # vitest
npm run lint           # eslint, zero warnings
npm run typecheck
npm run build          # tsc + vite build → dist/
npm run ci             # lint, typecheck, test, build, check:build, size-limit (what CI should run)
npm run lhci           # Lighthouse CI (needs Chrome; set CHROME_PATH)
npm run e2e            # Playwright suite (build first); E2E_BROWSERS=chromium to limit
npm run e2e:must       # only @must tests
npm run release:gate   # unit + @must (blocking) + @should (non-blocking) + coverage of must REQs
```
In the agent sandbox only Chromium is installed: `CHROME_PATH=/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell E2E_BROWSERS=chromium npm run e2e`
(Playwright's own browser download path does not exist there; Firefox/WebKit run in CI).
In the agent sandbox: Chrome is at `/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell`
(set `CHROME_PATH`). LHCI's own server teardown crashes there (no `ps`) and leaves `vite preview` running, so
prefer starting `npx vite preview --port <p>` yourself (save its PID) and run with `LHCI_EXTERNAL_SERVER=1 LHCI_PORT=<p>`.

## Conventions (enforced by lint and tests)
- Screens/components never reference `localStorage`/`sessionStorage`/`indexedDB`/`document.cookie`; go through `useRepository()`.
- No `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`; user text is plain React text children.
- No `console.*` (no-console error; production build also drops console/debugger). Error UI shows a generic message and logs nothing.
- One bundle: no `React.lazy`/dynamic imports for routes. JS budget 100 KB gzip (`size-limit`). No web fonts, no third-party resources.
- Show success (toasts, navigation) only after the repository returns a success status.
- Accessibility: native buttons/links; every input has a `<label>`; errors in `role="alert"` elements linked via `aria-describedby` with `aria-invalid`; dialogs via `Dialog`; announcements via `useToast`. Each screen test should include an axe check (`axeViolations()` must be `[]`).
- Set `document.title` per screen.
- Tests that must inspect real browser storage go in `*.storage.test.ts(x)` files (ESLint allows storage there only); all other tests use the memory repository via `renderApp`.
- Layout widths: tiles use natural height on phones and `sm:aspect-[1.586]` from 640 px. Never combine `aspect-*` with `min-h-*` without `w-full` (it forces width and overflows at 320 px).
- Acceptance tests: every Playwright test title carries `@must` or `@should` and the `@REQ-nnn` it verifies; add new requirements to `e2e/requirements.json`. e2e files are `*.spec.ts` (Vitest only picks up `src/**/*.test.*` and `scripts/**/*.test.mjs`).
- Visual design: follow `DESIGN.md` (tokens in `src/index.css`); extend it rather than starting a new style.
