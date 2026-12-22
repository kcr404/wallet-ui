# Card Wallet — design direction

## Who and why
One person keeping reference records of their own payment and loyalty cards
in their browser: "which card was the debit one ending 4821?", "what's my
supermarket loyalty number?". They open it briefly, find one card, and leave.
The UI should feel **calm, trustworthy and tactile** — like a well-made leather
wallet, not a banking dashboard.

## Type
No web fonts (load-time budget): system faces only.
- Display / headings: `Iowan Old Style, Palatino Linotype, Georgia, serif`
  (token `--font-display`). Gives warmth and a personal-object feel.
- Body / UI: `system-ui, -apple-system, Segoe UI, Roboto, sans-serif` (`--font-sans`).
- Digits (last 4, loyalty numbers, expiry): `ui-monospace, SF Mono, Menlo, Consolas`
  (`--font-mono`), always `tabular-nums`.
- Scale (rem): 0.8125 caption · 0.9375 body-sm · 1 body · 1.25 h3 · 1.625 h2 · 2.25 h1.
  Headings weight 600, body 400, labels 500. Body line length ≤ 70ch.

## Colour roles (CSS variables in `src/index.css` `@theme`)
| role | token | value |
|---|---|---|
| background | `--color-paper` | `#F4F1EA` (warm paper) |
| surface | `--color-surface` | `#FFFFFF` |
| surface sunken | `--color-sunken` | `#EBE6DA` |
| text | `--color-ink` | `#1C1B18` |
| muted text | `--color-muted` | `#5B574F` (≥ 6:1 on paper) |
| border | `--color-line` | `#D9D2C3` |
| accent (primary actions, focus) | `--color-accent` | `#1F5C4E` (bottle green) |
| accent hover | `--color-accent-strong` | `#174539` |
| accent tint | `--color-accent-soft` | `#DCEAE4` |
| highlight (stitching, small details only) | `--color-brass` | `#B08A1E` |
| success | `--color-success` | `#2F6B3A` |
| warning | `--color-warning` | `#8A5300` |
| error | `--color-danger` | `#A3261B` |

Mostly paper and ink; green only for the one primary action per screen and
for focus. Colour is never the only signal (labels/icons accompany it).

## Space, radii, elevation
- Spacing: Tailwind 4px scale; use 2/3/4/6/8/12 steps. Groups separated by 8+.
- Radii: `--radius-card` 14px (card tiles, like a real card's corners),
  `--radius-ctl` 8px (buttons, inputs), dialogs 16px.
- Elevation: flat by default. Only card tiles and dialogs lift:
  `--shadow-card` (1px hairline + soft 6px drop), `--shadow-dialog`.

## Layout
Single column, max width 64rem, 16px gutters on mobile, 24px from 640px.
Compact and scannable. The card list is a grid: 1 col, 2 at 640px, 3 at 1024px.
Each screen has one focal heading and one primary action.

## Signature element
**Stitching.** The app header sits on a dark green "pocket" band with a
dashed brass stitch line along its bottom edge (`.stitch` utility). The same
stitch appears as the dashed border of empty states. Use it sparingly — never
on more than one or two elements per screen.

## Components
- **Buttons**: native `<button>`/`<a>`. Primary = accent fill, white text;
  secondary = surface with line border; danger = `--color-danger` fill.
  Height 44px min (touch target), radius `--radius-ctl`, weight 500.
  Hover darkens; disabled 50% opacity with `cursor-not-allowed`.
- **Focus**: always visible — 3px accent outline, 2px offset (`:focus-visible`).
- **Inputs**: label above (weight 500), 44px height, surface fill, line border,
  accent border + ring on focus; error = danger border, message below in
  danger colour with an icon, linked by `aria-describedby`, `role="alert"`.
- **Card tiles**: links shaped like physical cards (aspect ~1.6, radius 14px),
  filled with the card's preset colour, nickname in display face, digits in mono.
  Card colour presets are theme tokens `--color-card-{forest,navy,claret,slate,brass,linen}`
  (white text on the first four, ink on brass and linen; classes in `COLOUR_PRESETS`).
  Layout: issuer + type pill on top, nickname, optional expiry chip (white pill, clock icon
  + warning text for "Expires soon", alert icon + danger text for "Expired"), then
  `•••• last4` bottom-left and network / MM/YY bottom-right. A soft white disc in the top
  corner gives the face some sheen. Hover lifts 2px. Loyalty tiles end with
  "Open to see the number". Natural height on phones, aspect 1.586 from 640px.
  Secondary and placeholder text on a card face never goes below 80% opacity
  (`opacity-80`); lower values fail 4.5:1 contrast on the forest preset.
- **Card form**: single column (max ~36rem) with the live preview tile in a 20rem
  right column from 1024px (sticky), above the form on smaller screens under a small
  uppercase "Preview" caption. Groups (identity · type-specific · colour + note) are
  separated by a hairline `border-line` rule. Short hints sit between label and input in
  muted 0.8125rem; the PIN warning uses `--color-warning` with an info icon. Choices with
  few options are chip radios (surface, line border; checked = accent border on
  accent-soft); colour presets are small card-shaped swatches with their name below.
  Digits inputs use the mono face. Save (primary) then Cancel (secondary) at the end.
- **Filters**: segmented control (radio group in a fieldset) on a sunken track; the
  checked segment is a surface pill with the card shadow.
- **Empty state**: dashed brass border (the stitch), display-face title, an info note on
  a sunken panel, one primary action. No-results uses a plain bordered surface panel.
- **Dialogs**: centred surface panel, max-width 28rem / 100% − 32px, dimmed ink
  backdrop at 45%, focus trapped; title in display face.
- **Toasts**: bottom-centre ink pill with paper text, polite live region,
  auto-dismiss after 5s.
- **Navigation**: header with wordmark linking home; no other chrome.
- **Icons**: inline SVG, 1.75px stroke, 20px, `currentColor`. No emoji.

## Motion
150–200ms ease-out for dialog/toast fade+rise; disabled under
`prefers-reduced-motion`.
