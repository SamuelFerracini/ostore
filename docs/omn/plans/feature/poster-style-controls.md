# Poster builder: text, layout and background controls

- Branch: `feature/poster-style-controls`
- Target: `main`
- Source: prompt

## Plan

# Poster builder: text, layout and background controls

## Problem

In admin mode, the admin picks products and makes a promo picture in the poster builder (`/admin/poster`). They can change only the texts, price labels, product order and size (feed or story). Fonts, weights, colours, the 3-column layout and the background are fixed in the CSS of `PosterCanvas.vue`. The admin wants more freedom, and wants their settings kept for next time.

## Goal

The admin can style the text, layout and background with a live preview. Every setting is saved in the browser and is there on the next visit. The downloaded PNG matches the preview.

## Details

### Code today

- `app/pages/admin/poster.vue`: controls, scaled preview and PNG export (`domToBlob` from `modern-screenshot`). Texts and size are saved in localStorage under `ostore_poster_fields`.

- `app/components/PosterCanvas.vue`: the poster at full export size. The 3 columns are hardcoded in several places: the `rows` and `cols` computeds, the `--tile` formula and the circle width.

- `app/composables/usePosterSelection.js`: picked products and price labels, under `ostore_poster_selection`. Do not change its storage format.

- `server/api/img.get.ts`: proxy for product photos. Do not widen its allowlist.

- UI strings: the `poster.*` keys in `app/locales/en.js` and `app/locales/th.js`.

### Text

- Title, subtitle, price labels, footer and credit each get: font, weight (regular, semi-bold, bold), size, colour and alignment (left, centre, right).

- Today the title and footer use Kanit 800, so "bold" must mean 800 for Kanit to keep the default look. For a font without 800, use its heaviest suitable weight.

- The footer also gets outline on/off and outline colour. It has an outline today.

- Offer about 6 fonts that support Thai and look clearly different, for example Kanit, Prompt, Sarabun, Mitr, IBM Plex Sans Thai and Noto Serif Thai. Bundle them with `@fontsource` packages at exact versions, as Kanit is today. Show each font name in its own font. Load them only on the poster page, so customers download nothing extra.

- `waitForAssets` waits only for Kanit today. Make it wait for every font and weight in use, for both Thai and Latin text.

### Layout

- 2, 3 or 4 columns. A short last row stays centred, as today.

- Add a square size, 1080×1080, beside feed (1080×1350) and story (1080×1920).

- Tile gap, corner roundness and tile colour.

- Price position: under the photo (today) or overlapping the bottom edge of the photo.

- All rows must still fit the poster for each size and column count. Two-line price labels must still work.

### Background

- Background colour.

- The pink circle: on/off, colour and size.

- An optional uploaded background picture that fills the poster, with an opacity control and a remove button.

### Saving

- Save changes automatically in this browser. No server storage and no login change.

- Keep settings in localStorage. Keep uploaded pictures in IndexedDB, because localStorage is too small. Put picture storage in its own composable: the next work unit reuses it for logos and photos.

- Accept PNG, JPG and WebP. Scale large pictures down on upload and keep PNG transparency. Show a clear message when a file is not supported or storage is full.

- Keep the texts and size already saved under `ostore_poster_fields`. Missing or invalid saved values fall back to the default, one value at a time.

- Add "Reset style". It resets the look, not the texts or the picked products. Ask for confirmation with the existing `useConfirm`.

### Look and use

- With no style changes, the poster must look the same as today.

- Group the controls in collapsible sections so the page stays short. The admin also uses a phone: controls must work at 375px wide, with the preview easy to reach.

- Match the builder's existing look, in light and dark mode. Use the `frontend-design` plugin for the controls.

- Add all strings in English and Thai.

### Not in this unit

Free pictures and logos, badges, the repeated watermark and named styles come in the next unit. Products stay in an automatic grid and are not dragged freely.

## Testing

Start the app with `npm run dev` in this worktree. Use Claude in Chrome to check the builder and the PNG. Before you change the canvas, export a default poster to compare against later. Admin mode needs the admin password at `/admin`: ask the user to log in if you do not have it.

## Done when

- [x] Each text has its own font, weight, size, colour and alignment, and the PNG matches the preview.

- [x] 2, 3 and 4 columns work in feed, square and story with 1, 5 and 12 products, with nothing cut off or overlapping by mistake.

- [x] Background colour, circle and background picture work and appear in the PNG.

- [x] After a page reload, every setting and the background picture are still there. Texts saved before this change are kept.

- [x] With default settings, the poster looks the same as before.

- [x] Customers see no change and download no poster fonts.

- [x] `npm test` and `npm run build` pass. Reading saved settings (defaults, old data, invalid data) has tests.
