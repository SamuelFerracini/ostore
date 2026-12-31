// Splitting the picked products into poster pages. Pure JS with no Nuxt
// imports so node can test it.

// One page of the picks. Pages count from 1. A page outside the range gives the
// nearest one, and no picks give one empty page. `start` is the index of the
// page's first item.
export const posterPage = (items, page, perPage) => {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const n = Math.min(pages, Math.max(1, Math.trunc(page) || 1));
  const start = (n - 1) * perPage;
  return { page: n, pages, start, items: items.slice(start, start + perPage) };
};

// poster-feed-1080x1350-2026-12-31.png, with "-page-03" before .png when there
// are several pages. Zeros keep the files of one export in page order.
export const posterFileName = ({ size, width, height, date, page, pages }) => {
  const suffix = pages > 1 ? `-page-${String(page).padStart(String(pages).length, "0")}` : "";
  return `poster-${size}-${width}x${height}-${date}${suffix}.png`;
};
