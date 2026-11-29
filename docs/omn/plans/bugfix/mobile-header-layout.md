# Fix mobile header layout

- Branch: `bugfix/mobile-header-layout`
- Target: `main`
- Source: prompt

## Plan

## Problem

On mobile (~375px wide) the site header in `app/components/AppHeader.vue` is broken:

- Logo ("Nonlapan / Pre Order") takes the first row alone; the action buttons (TH locale toggle, dark-mode toggle, wishlist heart, "Bag" cart button) wrap onto a second row, pushed right, and look oversized.

- Search bar is a third row, category chips (`ButtonSelectCategory.vue`: Sale, All, Rings, Charms, Brac…) a fourth row.

- Result: the sticky header eats a huge share of the viewport, and product card titles ("Openwork Charm", "Dangle Charm") look clipped right under the header.

## Goal

A compact, tidy mobile header. Desktop (`lg:` and up) stays as it is.

## Details

- Keep logo and action buttons on one row on mobile: logo left, actions right. Shrink the logo/wordmark and icon buttons on small screens; consider making the cart button icon-only with the count badge on mobile (keep the "Bag" label from `lg:`). Keep tap targets at least 44px or close.

- Search stays full width on its own row below.

- Category chips row: keep horizontal scroll, but reduce vertical padding/size on mobile so it isn't so tall; make sure the scroll doesn't cause horizontal page overflow.

- Make sure content below the sticky header is not hidden/clipped (check the products page top spacing and any `--admin-bar-h` offset).

- Check both light and dark mode, and TH/EN locales (TH labels may be longer).

- No horizontal page scroll at 320px, 375px, 414px.

## Tools

Claude in Chrome: open the app locally, resize to phone widths (320/375/414) and desktop, take screenshots to verify before and after. Start the dev server yourself (check package.json for the dev script).

## Done when

- [x] At 320–414px the header shows logo + actions on one row, search on the next, chips on the next, with no overflow or clipping.

- [x] Product cards below the header are fully visible on load.

- [x] Desktop layout unchanged.

- [x] Verified in Chrome in light and dark mode.
