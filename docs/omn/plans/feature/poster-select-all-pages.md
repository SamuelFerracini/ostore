# Poster: select a whole category and split into pages

- Branch: `feature/poster-select-all-pages`
- Target: `main`
- Source: prompt

## Plan

# Poster: select a whole category and split into pages

## Problem

In admin mode, products are picked for the poster one at a time with the + on each product card. Picking a whole category (up to 269 products, or 663 in all-sale) is not practical. The poster builder also puts every picked product on a single image, so a large pick gives unreadable tiny photos.

## Goal

1. On the products page, an admin can select or unselect every product in the current list with one click.

2. The poster builder splits the picked products into pages of X products (default 12), with a preview per page and PNG downloads.

## Details

### Select all / Unselect all (`app/pages/products.vue`, `app/composables/usePosterSelection.js`)

- Show the controls only when `isAdmin` is true, near the heading, sort and price filter. Customers must see no change.

- They act on **every product matching the current list**: category, search and price filter, in the current sort order. This includes products not yet loaded by infinite scroll. `searchProducts` in `app/composables/store.js` returns one page of items plus `total`; get the full list through it rather than copying its filter logic.

- Select all adds only the products not already picked, after the existing picks. Existing picks keep their order and custom price label.

- Unselect all removes only the products in the current list. Picks from other categories stay. (The poster bar's existing Clear still removes everything.)

- Show the number affected, for example "Select all (269)". Disable an action when it would do nothing.

- Add bulk add and bulk remove to `usePosterSelection`, each with one state update and one localStorage write.

- `ProductCard.vue` scans the picks several times per card (`isSelected`, `findIndex`). With hundreds of picks and cards this is quadratic, so use a shared computed id-to-position lookup.

### Pages (`app/pages/admin/poster.vue`, `app/utils/posterStyle.js`)

- Add a "Products per page" control in the Layout section: whole numbers, 1 to 24, default 12. Store it in `look.layout` using the existing `POSTER_RANGES` / `STYLE_RULES` pattern, so it autosaves, belongs to named styles and resets with the look. Styles saved before this change must read back as 12.

- Put the page-splitting logic in a pure function in `app/utils/` so node can test it.

- Pass only the current page's items to `PosterCanvas`. Title, footer, look, pictures and badges are the same on every page. A last page with fewer products lays out as a poster with that many products does today.

- Above the preview, show previous / next and "Page 2 of 23" when there is more than one page. It must also work in the compact sticky phone preview. Keep the current page valid when products are removed or the page size changes.

- In the product list, make it clear where each page starts. Numbering stays continuous, and moving an item can carry it across pages.

- Downloads: with one page, keep today's single button. With several, offer "Download this page" and "Download all pages". All pages saves separate PNG files one after another, without a new dependency, and shows progress such as "Making 3 of 23".

- Add the page number to file names when there are several pages.

- Export must wait for each page's own images, fonts and label measurement before capturing: reuse `waitForAssets`. Return to the page the admin was viewing afterwards. Prevent edits or page changes from mixing into a running export.

- If a page has an image that fails to load, do not save a broken PNG. Stop, go to that page, and show an error that names the page.

### Text

Add every new string to both `app/locales/en.js` and `app/locales/th.js`.

### Out of scope

ZIP files, different texts or styles per page, and page numbers printed on the poster.

## Tools

Use Claude in Chrome to check the pages on your own dev server, started from this worktree. See `README.md` and `.env.example` for admin login setup. Do not change the main checkout's environment.

## Done when

- [x] `npm test` passes, with new tests for page splitting (exact multiple, remainder, empty, out-of-range page) and for the page-size default and limits.

- [x] In Chrome: select all on a category picks its full total without scrolling; unselect all leaves picks from another category and their labels untouched; the same works with a price filter and a search.

- [x] In Chrome: 30 picks give pages of 12, 12 and 6. Changing the page size updates them, and the value survives a reload.

- [ ] "Download all pages" on those 30 picks saves 3 correct PNGs, each with its own products. "Download this page" saves only the current one.

- [x] The page controls work at desktop and phone width, in light and dark mode.

- [x] With admin mode off, the products page looks the same as before.
