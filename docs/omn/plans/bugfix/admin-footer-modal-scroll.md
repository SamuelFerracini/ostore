# Hide footer in admin, keep scroll on modal close

- Branch: `bugfix/admin-footer-modal-scroll`
- Target: `main`
- Source: prompt

## Plan

## Problem

Two issues in the Nuxt store app:

1. In admin mode, the footer UI still shows at the bottom of store pages. Admins do not need it.

2. When a user opens a product (ProductModal) from the product list and then closes it, the page jumps back to the top. They lose their place in the list.

## Goal

1. In admin mode, hide all footer UI rendered by `app/components/AppFooter.vue`: the desktop footer, the fixed phone bottom bar, and the floating desktop chat pill.

2. After closing the product modal, the page stays at the same scroll position and the loaded products stay loaded.

## Details

**Admin footer**

- Admin state comes from `useAdmin()` (`isAdmin`), see `app/composables/useAdmin.js` and how `app/components/PosterBar.vue` uses it.

- Either wrap `<AppFooter />` in `app/app.vue` with `v-if="!isAdmin"` or gate inside the component. Pick the cleaner one.

- `app/app.vue` `<main>` has `pb-[96px] lg:pb-0` to clear the phone bar. Drop that padding in admin mode if the phone bar is hidden, but keep enough room for `PosterBar` if it is visible (check PosterBar's position).

- Non-admin users must see no change.

**Scroll on modal close**

- Opening/closing the modal changes `?product=<id>` via `router.replace` (`app/composables/useProductModal.js`).

- Likely root cause: `app/pages/products.vue` (around line 72) watches the whole `route.query`. Any query change resets `page`, clears `productsData`, refetches and calls `window.scrollTo(0, 0)`. The `product` param triggers this on open and on close.

- Fix: make that watcher ignore the `product` query key (for example compare the query without `product`). Real filter/sort/category changes must still reset and scroll to top.

- Check other pages that render product lists and open the modal (`app/pages/index.vue`, `favorites.vue`, `categories.vue`) for the same pattern, and fix them the same way.

- Check that the modal's body scroll lock (`document.body.style.overflow` in `app/components/ProductModal.vue`) does not itself cause a jump on close. Also check deep link and browser Back/Forward still open/close the modal.

## Done when

- [ ] Admin mode: no footer, no phone bottom bar, no chat pill. Normal mode: unchanged.

- [ ] Scroll down the products list (past the first page of infinite load), open a product, close it (X, Esc, backdrop, browser Back): position and loaded items are kept.

- [ ] Changing filter/sort/category still resets the list and scrolls to top.

- [ ] Verified in the running app (use the `run` skill to launch it), on desktop and phone widths.
