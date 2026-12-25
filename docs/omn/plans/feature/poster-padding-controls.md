# Poster editor: page and grid padding sliders

- Branch: `feature/poster-padding-controls`
- Target: `main`
- Source: prompt

## Plan

# Poster editor: page and grid padding sliders

## Problem

In the poster editor (`/admin/poster`), users can change columns, the gap between products and text sizes, but not the empty space around the page or around the product grid. Both are fixed in the CSS of `app/components/PosterCanvas.vue`, so the product photos cannot use that space.

Current fixed values:

- `.poster`: padding 72px top, 64px sides, 60px bottom

- `.poster--story`: padding 170px top, 190px bottom (keeps text clear of Instagram's story chrome)

- `.poster__stage`: margin 36px above and below the grid

## Goal

Add two sliders to the Layout section, next to the existing gap slider:

1. **Page padding**: space between the poster's edges and its content.

2. **Space around the grid**: space above and below the product grid.

Lowering them gives the grid more room, so the photos grow when that side was limiting them.

## Details

- Add `pagePadding` and `gridPadding` to `POSTER_RANGES` and to `STYLE_RULES.layout` in `app/utils/posterStyle.js`. Both are a % of the current spacing: min 0, max 150, step 5, default 100. Saved looks without these values then get 100 and look exactly as before.

- Add two `PosterRange` controls in `app/pages/admin/poster.vue`, with labels in every language the `poster.*` strings have. Make the labels clearly different from the existing gap label.

- Pass the values to `PosterCanvas.vue` as CSS variables through `rootStyle`, like the existing ones.

- Page padding scales the sides in every size, and top and bottom in feed and square. In story size, keep the 170px and 190px top and bottom fixed.

- `.poster__credit` has negative margins (`-44px -28px 15.2px`) that pull it into the page padding. Scale them with the padding so it never leaves the poster. In feed and square, with `p` as the padding factor, use `-44px * p` for top, `-28px * p` for the sides and `max(0px, 44px * p - 28.8px)` for bottom. This equals today's values at 100% and stops the credit from overlapping the title at low values. In story, scale only the side margins.

- The grid already measures its free space (`useElementSize(stage)`), so `posterGrid()` should need no change.

- Saving, named styles and reset go through `checkPosterStyle`, so they should work without extra code. Confirm it.

Out of scope: separate sliders per side, changes to the gap slider, and changes to placed pictures and badges.

## Done when

- [ ] Both sliders update the preview live, and the values survive a reload, a saved named style and a reset.

- [ ] At 100% the poster looks the same as before in feed, square and story.

- [ ] At 0% in all three sizes, the credit and title do not overlap, no text is cut off at the edges, and the photos grow where there is room.

- [ ] The tests in `tests/posterStyle.test.mjs` cover the defaults, out-of-range values and old saved looks without the new values. `npm test` passes.

- [ ] Checked with Claude in Chrome on the worktree's own dev server (`npm run dev`, on a free port): preview at 0%, 100% and 150%, plus one downloaded PNG that matches the preview. If admin access blocks the check, ask the user instead of working around it.
