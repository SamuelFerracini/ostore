# Poster builder: pictures, badges, watermark and saved styles

- Branch: `feature/poster-extras-saved-styles`
- Target: `feature/poster-style-controls`
- Source: prompt

## Plan

# Poster builder: pictures, badges, watermark and saved styles

## Problem

The admin makes promo pictures in the poster builder (`/admin/poster`). The previous unit (`feature/poster-style-controls`, already merged into this branch) added text, layout and background controls that save in the browser. The admin still cannot add a logo, a promo badge or a repeated watermark, or keep several looks to switch between.

The target is a poster they made by hand:

- Square, white, with a large pale pink circle.

- A bold black Thai title over a regular-weight subtitle.

- 12 products in 4 columns, on light grey square tiles. The price overlaps the bottom of each tile.

- A yellow rounded badge with bold text ("โปรถึง 6 มกรานี้ค่ะ") over the grid, between rows 1 and 2.

- A faint white "FB: Nonlapan Saisuwan" repeated across the photos.

- Two brand logos with "×" between them, centred at the bottom.

## Goal

The admin can build a poster like that one without another app, and save the look under a name to use again.

## Details

Read `app/pages/admin/poster.vue`, `app/components/PosterCanvas.vue`, and the settings and picture storage added by the previous unit. Reuse them.

### Pictures and badges

- **Pictures:** upload one or more (logos, photos). Reuse the existing picture storage, file types and size limits.

- **Badges:** text with font, weight, size, text colour, background colour and corner roundness. The default is a yellow rounded badge with bold dark text. A transparent background makes it plain free text, such as "×".

- Both can be dragged on the preview with mouse or touch, resized, brought forward, sent back, duplicated and deleted. Pictures keep their proportions.

- Dragging must follow the pointer correctly while the preview is scaled down. Dragging on a phone must not scroll the page, but touching the rest of the preview still scrolls.

- Offer a keyboard way to move and delete the selected element.

- Store positions relative to the poster size, so elements stay inside the poster when the size changes between feed, square and story.

- Selection outlines and handles never appear in the PNG.

### Watermark

- Repeated faint text over the product photos: on/off, text, colour, opacity and size. Off by default. Default text: "FB: Nonlapan Saisuwan".

- It sits above the photos, below prices, pictures and badges.

### Saved styles

- Save the current look under a name, apply it, update it, rename it and delete it. Confirm before deleting, and before applying a style replaces unsaved changes.

- A style holds the texts, size, text styles, layout, background, pictures, badges and watermark. It does not hold the picked products or their price labels.

- Everything is saved in this browser: localStorage for settings, IndexedDB for pictures. The current work also keeps saving automatically, even without a named style.

- Delete a stored picture only when neither the current poster nor any saved style uses it. This includes the background picture from the previous unit: its remove button must not delete a picture that a saved style still uses.

### Look and use

- Products stay in the automatic grid.

- Controls work at 375px wide, in light and dark mode. Use the `frontend-design` plugin for them.

- Add all strings to `app/locales/en.js` and `app/locales/th.js`.

## Testing

Start the app with `npm run dev` in this worktree. Use Claude in Chrome to rebuild the poster described in Problem and check the PNG, on desktop and at 375px wide. Admin mode needs the admin password at `/admin`: ask the user to log in if you do not have it. For the two logos, use any two placeholder pictures with transparency if the user has not given you real ones.

## Done when

- [x] The poster described in Problem can be built in the builder, and the PNG matches the preview.

- [x] Pictures and badges can be moved, resized, layered, duplicated and deleted, with mouse and touch.

- [x] No handles or outlines appear in the PNG.

- [x] Switching between feed, square and story keeps every element inside the poster.

- [x] After a reload, the pictures, badges, watermark and saved styles are still there.

- [x] Applying a saved style restores the full look and leaves the picked products alone.

- [x] Deleting a style does not break pictures used elsewhere.

- [x] Settings saved by the previous unit still load, and customers see no change.

- [x] `npm test` and `npm run build` pass. Saved styles and picture clean-up have tests.
